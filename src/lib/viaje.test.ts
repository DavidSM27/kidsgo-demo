import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { recuentoViajes, turnosDeGrupo, proximoViaje } from "./acceso";
import { actualizarEstados, MARGEN_AUTOCOMPLETAR_H, repartirSemana } from "./acciones";
import { puedeValorar, valorar, viajesPorValorar } from "./confianza";
import type { DemoData, Turno } from "./types";
import { avisosPorDia, avisosVisibles, estadoViaje, limpiarSimulacion, limpiarSimulacionesAbiertas, progresoViaje, viajeSimulado, listaNombres, marcarEntrega, marcarLlegada, marcarRecogido, paradasDelTurno, pasoSimulacion, prepararSimulacion, textoAviso, turnosDeHoyComoConductor, viajeDelConductor } from "./viaje";

const D = (f: string, h = "00:00") => new Date(`${f}T${h}:00`);
const HOY = "2030-01-09"; // miércoles
const AHORA = D(HOY, "08:40");
const YO = "usr-fam-1-1"; // conduce
const G = "grupo-1";
const turno = (p: Partial<Turno> = {}): Turno => ({ id: "t1", grupoId: G, fecha: HOY, tramo: "ida", conductorFamiliaId: "fam-1-1", estado: "pendiente", ...p });
/** Seed sin turnos ni avisos, con un turno de hoy. */
const base = (t: Partial<Turno> = {}): DemoData => ({ ...crearSeed(), turnos: [turno(t)], avisos: [], valoraciones: [] });
const nombresDe = (d: DemoData, fam: string) => d.familias.find((f) => f.id === fam)!.hijos.map((h) => h.nombre);

describe("textos", () => {
  it("lista de hijos con singular y plural", () => {
    expect(listaNombres(["Lucía"])).toBe("Lucía");
    expect(listaNombres(["Lucía", "Pablo"])).toBe("Lucía y Pablo");
    expect(listaNombres(["Lucía", "Pablo", "Ana"])).toBe("Lucía, Pablo y Ana");
    expect(textoAviso("recogido", ["Lucía"])).toBe("Lucía ha subido al coche");
    expect(textoAviso("recogido", ["Lucía", "Pablo"])).toBe("Lucía y Pablo han subido al coche");
    expect(textoAviso("recogido_vuelta", ["Lucía"])).toBe("Lucía ha salido del colegio en el coche");
    expect(textoAviso("llegada_casa", ["Lucía", "Pablo", "Ana"])).toBe("Lucía, Pablo y Ana han llegado a casa");
    expect(textoAviso("llegada_colegio", [])).toBe("Han llegado al colegio");
  });
});

describe("quién puede marcar", () => {
  it("el conductor validado de hoy sí", () => {
    expect(marcarRecogido(base(), YO, "t1", "fam-1-2", AHORA).error).toBeUndefined();
  });
  it.each([
    ["una familia que no conduce", "usr-fam-1-2"],
    ["una familia de otro grupo", "usr-fam-1-5"],
    ["una familia de otro colegio", "usr-fam-2-1"],
    ["el admin", "usr-admin-1"],
    ["sin sesión", null],
  ])("%s no", (_, u) => {
    const d = base();
    for (const r of [marcarRecogido(d, u, "t1", "fam-1-2", AHORA), marcarLlegada(d, u, "t1", AHORA), marcarEntrega(d, u, "t1", "fam-1-2", AHORA)]) {
      expect(r.error).toBe("Este viaje no está disponible.");
      expect(r.data).toBe(d);
    }
  });
  it("no en un turno de otro día, completado o simulado", () => {
    expect(marcarRecogido(base({ fecha: "2030-01-08" }), YO, "t1", "fam-1-2", AHORA).error).toBe("Este viaje no está disponible.");
    expect(marcarRecogido(base({ estado: "completado" }), YO, "t1", "fam-1-2", AHORA).error).toBe("Este viaje no está disponible.");
    expect(marcarRecogido(base({ simulado: true }), YO, "t1", "fam-1-2", AHORA).error).toBe("Este viaje no está disponible.");
    expect(marcarLlegada(base({ simulado: true }), YO, "t1", AHORA).error).toBe("Este viaje no está disponible.");
  });
  it("viajeDelConductor solo para su conductor y de hoy", () => {
    expect(viajeDelConductor(base(), YO, "t1", AHORA)?.paradas.length).toBe(3);
    expect(viajeDelConductor(base(), "usr-fam-1-2", "t1", AHORA)).toBeNull();
    expect(viajeDelConductor(base(), YO, "t1", D("2030-01-10"))).toBeNull();
    expect(viajeDelConductor(base({ simulado: true }), YO, "t1", AHORA)).toBeNull();
  });
});

describe("ida", () => {
  it("no se recoge dos veces a la misma familia ni se llega sin recoger a nadie", () => {
    const d = base();
    expect(marcarLlegada(d, YO, "t1", AHORA).error).toBe("Marca primero a quién has recogido.");
    const r = marcarRecogido(d, YO, "t1", "fam-1-2", AHORA);
    expect(marcarRecogido(r.data, YO, "t1", "fam-1-2", AHORA).error).toBe("Ya está recogido.");
    expect(marcarRecogido(r.data, YO, "t1", "fam-9-9", AHORA).error).toBe("Esa familia no está en el viaje.");
  });
  it("pendiente → en curso al primer aviso → completado al llegar", () => {
    let d = base();
    d = marcarRecogido(d, YO, "t1", "fam-1-2", AHORA).data;
    expect(d.turnos[0].estado).toBe("en_curso");
    d = marcarRecogido(d, YO, "t1", "fam-1-3", AHORA).data;
    expect(d.turnos[0].estado).toBe("en_curso");
    expect(Object.keys(estadoViaje(d, "t1").recogidas).sort()).toEqual(["fam-1-2", "fam-1-3"]);
    expect(estadoViaje(d, "t1").llegada).toBeNull();
    d = marcarLlegada(d, YO, "t1", AHORA).data;
    expect(d.turnos[0].estado).toBe("completado");
    expect(estadoViaje(d, "t1").llegada).toBe(AHORA.toISOString());
    const a = d.avisos.find((x) => x.familiaId === "fam-1-2")!;
    expect(a).toMatchObject({ tipo: "recogido", fecha: AHORA.toISOString(), texto: textoAviso("recogido", nombresDe(d, "fam-1-2")) });
    const llegada = d.avisos.find((x) => x.tipo === "llegada_colegio")!;
    expect(llegada.texto).toBe("Han llegado al colegio");
    expect(llegada.familiaId).toBe("fam-1-2"); // faltaba fam-1-1: solo se avisa a quienes iban en el coche
    // Ya completado: nada más.
    expect(marcarLlegada(d, YO, "t1", AHORA).error).toBe("Este viaje no está disponible.");
  });
});

describe("vuelta", () => {
  it("salida del colegio avisa a todas; entregar a la última completa", () => {
    let d = base({ tramo: "vuelta" });
    expect(marcarEntrega(d, YO, "t1", "fam-1-2", AHORA).error).toBe("Primero marca la salida del colegio."); // aún no han salido
    d = marcarRecogido(d, YO, "t1", "fam-1-1", AHORA).data;
    expect(d.avisos.map((a) => [a.tipo, a.familiaId])).toEqual([["recogido_vuelta", "fam-1-1"], ["recogido_vuelta", "fam-1-2"], ["recogido_vuelta", "fam-1-3"]]);
    expect(d.turnos[0].estado).toBe("en_curso");
    expect(marcarRecogido(d, YO, "t1", "fam-1-1", AHORA).error).toBe("Ya has salido del colegio."); // ya han salido
    for (const f of ["fam-1-3", "fam-1-1"]) d = marcarEntrega(d, YO, "t1", f, AHORA).data;
    expect(d.turnos[0].estado).toBe("en_curso");
    expect(marcarEntrega(d, YO, "t1", "fam-1-3", AHORA).error).toBe("Ya está en casa."); // ya en casa
    d = marcarEntrega(d, YO, "t1", "fam-1-2", AHORA).data;
    expect(d.turnos[0].estado).toBe("completado");
    expect(d.avisos.filter((a) => a.tipo === "llegada_casa")).toHaveLength(3);
  });
  it("llegar en la vuelta deja en casa a quien falta", () => {
    let d = marcarRecogido(base({ tramo: "vuelta" }), YO, "t1", "fam-1-1", AHORA).data;
    d = marcarLlegada(d, YO, "t1", AHORA).data;
    expect(d.turnos[0].estado).toBe("completado");
    expect(Object.keys(estadoViaje(d, "t1").entregadas)).toHaveLength(3);
  });
});

describe("visibilidad de avisos", () => {
  const d = (() => {
    let x = base();
    for (const f of ["fam-1-1", "fam-1-2", "fam-1-3"]) x = marcarRecogido(x, YO, "t1", f, AHORA).data;
    return marcarLlegada(x, YO, "t1", AHORA).data;
  })();
  const visibles = (u: string | null) => avisosVisibles(d, u).map((a) => [a.tipo, a.familiaId]);
  it("la destinataria ve el suyo y los de todo el grupo; no los de otra familia", () => {
    expect(visibles("usr-fam-1-2")).toEqual(expect.arrayContaining([["recogido", "fam-1-2"], ["llegada_colegio", undefined]]));
    expect(visibles("usr-fam-1-2")).toHaveLength(2);
  });
  it("el conductor ve todos", () => {
    expect(avisosVisibles(d, YO)).toHaveLength(4);
  });
  it("otro grupo, otro colegio, admin y sin sesión no ven nada", () => {
    for (const u of ["usr-fam-1-5", "usr-fam-2-1", "usr-admin-1", "usr-fam-1-14", null]) expect(avisosVisibles(d, u)).toEqual([]);
  });
  it("ordenados del más reciente al más antiguo y por día", () => {
    const e = { ...d, avisos: d.avisos.map((a, i) => ({ ...a, fecha: new Date(AHORA.getTime() + i * 60000).toISOString() })) };
    const f = avisosVisibles(e, YO).map((a) => a.fecha);
    expect(f).toEqual([...f].sort().reverse());
    expect(avisosPorDia(e, YO, HOY)).toHaveLength(4);
    expect(avisosPorDia(e, YO, "2030-01-08")).toHaveLength(0);
  });
});

describe("paradas", () => {
  it("ida: puntos en orden; las familias sin punto, al final", () => {
    const d = base();
    const quitado = { ...d, grupos: d.grupos.map((g) => (g.id === G ? { ...g, puntos: g.puntos.filter((p) => p.familiaId !== "fam-1-2") } : g)) };
    expect(paradasDelTurno(d, d.turnos[0]).map((p) => p.familiaId)).toEqual(["fam-1-1", "fam-1-2", "fam-1-3"]);
    const p = paradasDelTurno(quitado, d.turnos[0]);
    expect(p.map((x) => x.familiaId)).toEqual(["fam-1-1", "fam-1-3", "fam-1-2"]);
    expect(p[2].punto.ubicacion).toEqual(d.familias.find((f) => f.id === "fam-1-2")!.casa);
    expect(p[2].hijosNombres).toEqual(nombresDe(d, "fam-1-2"));
  });
  it("vuelta: una salida del colegio con todos los hijos y luego cada entrega", () => {
    const d = base({ tramo: "vuelta" });
    const p = paradasDelTurno(d, d.turnos[0]);
    expect(p.map((x) => x.familiaId)).toEqual([undefined, "fam-1-1", "fam-1-2", "fam-1-3"]);
    expect(p[0].punto.nombre).toBe("Salida del colegio");
    expect(p[0].hijosNombres).toEqual(["fam-1-1", "fam-1-2", "fam-1-3"].flatMap((f) => nombresDe(d, f)));
  });
  it("las familias no validadas no son parada", () => {
    const d = base();
    const baja = { ...d, familias: d.familias.map((f) => (f.id === "fam-1-3" ? { ...f, estado: "baja" as const } : f)) };
    expect(paradasDelTurno(baja, d.turnos[0]).map((p) => p.familiaId)).toEqual(["fam-1-1", "fam-1-2"]);
  });
});

describe("turnos de hoy como conductor", () => {
  it("solo los míos, de hoy y sin completar", () => {
    const d = { ...base(), turnos: [turno(), turno({ id: "t2", tramo: "vuelta", estado: "completado" }), turno({ id: "t3", fecha: "2030-01-10" }), turno({ id: "t4", conductorFamiliaId: "fam-1-2" }), turno({ id: "t5", simulado: true })] };
    const r = turnosDeHoyComoConductor(d, YO, AHORA);
    expect(r.map((x) => x.turno.id)).toEqual(["t1"]);
    expect(r[0]).toMatchObject({ hora: "08:30", grupo: { id: G } });
    expect(turnosDeHoyComoConductor(d, "usr-admin-1", AHORA)).toEqual([]);
  });
});

describe("simulación", () => {
  const SABADO = D("2030-01-12", "11:00");
  const preparada = () => {
    const r = prepararSimulacion({ ...base(), turnos: [] }, YO, G, SABADO);
    return { d: r.data, id: r.turnoId! };
  };
  it("crea un turno de ida de hoy, aunque sea sábado, con un conductor distinto del usuario", () => {
    const { d, id } = preparada();
    expect(d.turnos.find((t) => t.id === id)).toMatchObject({ simulado: true, fecha: "2030-01-12", tramo: "ida", estado: "pendiente" });
    expect(d.turnos[0].conductorFamiliaId).not.toBe("fam-1-1");
    expect(["fam-1-2", "fam-1-3"]).toContain(d.turnos[0].conductorFamiliaId);
  });
  it("si nadie más puede conducir, conduce el usuario", () => {
    const d0 = { ...base(), turnos: [], familias: crearSeed().familias.map((f) => (f.id === "fam-1-2" || f.id === "fam-1-3" ? { ...f, coche: { tiene: false, plazasLibres: 0 } } : f)) };
    const r = prepararSimulacion(d0, YO, G, SABADO);
    expect(r.data.turnos[0].conductorFamiliaId).toBe("fam-1-1");
  });
  it("solo miembros validados; repetir sustituye la simulación anterior", () => {
    expect(prepararSimulacion(base(), "usr-fam-1-5", G, SABADO).error).toBe("No puedes simular este trayecto.");
    expect(prepararSimulacion(base(), "usr-admin-1", G, SABADO).error).toBe("No puedes simular este trayecto.");
    const { d, id } = preparada();
    const dp = pasoSimulacion(d, id, { tipo: "recogida", familiaId: "fam-1-1" }, SABADO);
    expect(dp.avisos).toHaveLength(1);
    const otra = prepararSimulacion(dp, YO, G, SABADO);
    expect(otra.data.turnos.filter((t) => t.simulado)).toHaveLength(1);
    expect(otra.data.avisos).toHaveLength(0);
    expect(otra.turnoId).not.toBe(id);
  });
  it("el paso solo opera sobre turnos simulados; el usuario recibe sus avisos como familia", () => {
    const real = base();
    expect(pasoSimulacion(real, "t1", { tipo: "recogida", familiaId: "fam-1-2" }, AHORA)).toBe(real);
    expect(pasoSimulacion(real, "t1", { tipo: "llegada" }, AHORA)).toBe(real);
    const { d: d0, id } = preparada();
    let d = d0;
    for (const f of ["fam-1-1", "fam-1-2", "fam-1-3"]) d = pasoSimulacion(d, id, { tipo: "recogida", familiaId: f }, SABADO);
    d = pasoSimulacion(d, id, { tipo: "llegada" }, SABADO);
    expect(d.turnos.find((t) => t.id === id)!.estado).toBe("completado");
    expect(avisosVisibles(d, YO).map((a) => [a.tipo, a.simulado])).toEqual(expect.arrayContaining([["recogido", true], ["llegada_colegio", true]]));
    expect(avisosVisibles(d, YO)).toHaveLength(2); // el suyo y la llegada
    expect(limpiarSimulacion(d, G).avisos).toHaveLength(0);
    expect(limpiarSimulacion(d, "grupo-2")).toBe(d);
  });
  it("no cuenta en Semana, recuento, próximo viaje, reparto ni valoraciones", () => {
    const { d: d0, id } = preparada();
    let d = d0;
    d = pasoSimulacion(pasoSimulacion(d, id, { tipo: "recogida", familiaId: "fam-1-1" }, SABADO), id, { tipo: "llegada" }, SABADO);
    expect(d.turnos.find((t) => t.id === id)!.estado).toBe("completado");
    expect(turnosDeGrupo(d, YO, G, "2030-01-07")).toHaveLength(0);
    expect(turnosDeGrupo(d, YO, G, "2030-01-14")).toHaveLength(0);
    expect(recuentoViajes(d, YO, G).every((r) => r.completados === 0 && r.pendientes === 0)).toBe(true);
    expect(proximoViaje(d, YO, G, D("2030-01-12", "07:00"))?.conductor).toBeNull();
    expect(viajesPorValorar(d, "usr-fam-1-2", SABADO)).toEqual([]);
    expect(puedeValorar(d, "usr-fam-1-3", id)).toBe(false);
    expect(valorar(d, "usr-fam-1-3", id, 5, "").error).toBe("No puedes valorar este viaje.");
    const rep = repartirSemana(d, YO, G, "2030-01-14", SABADO);
    expect(rep.data.turnos.find((t) => t.id === id)).toBeDefined();
    const conAsignadas = repartirSemana(d, YO, G, "2030-01-07", D("2030-01-07", "06:00"));
    expect(conAsignadas.data.turnos.find((t) => t.id === id)).toBeDefined();
  });
});

describe("autocompletar con margen", () => {
  const d = (t: Partial<Turno>) => ({ ...crearSeed(), turnos: [turno(t)] });
  const estado = (data: DemoData, ahora: Date) => actualizarEstados(data, ahora).turnos[0].estado;
  it(`hoy, un pendiente se da por hecho cuando pasan ${MARGEN_AUTOCOMPLETAR_H} h desde su hora`, () => {
    expect(MARGEN_AUTOCOMPLETAR_H).toBe(3);
    expect(estado(d({}), D(HOY, "08:31"))).toBe("pendiente"); // la hora ya pasó, el conductor puede seguir en ruta
    expect(estado(d({}), D(HOY, "11:29"))).toBe("pendiente");
    expect(estado(d({}), D(HOY, "11:30"))).toBe("completado");
  });
  it("los en curso de hoy no se tocan; los de días anteriores se completan", () => {
    expect(estado(d({ estado: "en_curso" }), D(HOY, "23:00"))).toBe("en_curso");
    expect(estado(d({ estado: "en_curso" }), D("2030-01-10", "00:01"))).toBe("completado");
    expect(estado(d({}), D("2030-01-10", "00:01"))).toBe("completado");
  });
  it("las franjas futuras no cambian", () => {
    const x = d({});
    expect(actualizarEstados(x, D(HOY, "07:00"))).toBe(x);
  });
});

describe("revisión de la fase 6", () => {
  it("el conductor ve sus avisos marcados como suyos; los demás no", () => {
    const d = marcarRecogido(base(), YO, "t1", "fam-1-2", AHORA).data;
    expect(avisosVisibles(d, YO).map((a) => a.conductor)).toEqual([true]);
    expect(avisosVisibles(d, "usr-fam-1-2").map((a) => a.conductor)).toEqual([false]);
  });
  it("llegar sin recoger a todos avisa solo a las familias recogidas; con todos, al grupo", () => {
    let d = marcarRecogido(base(), YO, "t1", "fam-1-2", AHORA).data;
    d = marcarLlegada(d, YO, "t1", AHORA).data;
    const llegadas = d.avisos.filter((a) => a.tipo === "llegada_colegio");
    expect(llegadas.map((a) => a.familiaId)).toEqual(["fam-1-2"]);
    expect(avisosVisibles(d, "usr-fam-1-3").filter((a) => a.tipo === "llegada_colegio")).toEqual([]);
    expect(avisosVisibles(d, "usr-fam-1-2").filter((a) => a.tipo === "llegada_colegio")).toHaveLength(1);
    let t = base();
    for (const f of ["fam-1-1", "fam-1-2", "fam-1-3"]) t = marcarRecogido(t, YO, "t1", f, AHORA).data;
    t = marcarLlegada(t, YO, "t1", AHORA).data;
    expect(t.avisos.filter((a) => a.tipo === "llegada_colegio").map((a) => a.familiaId)).toEqual([undefined]);
  });
  it("limpiarSimulacionesAbiertas quita las simuladas sin completar y deja el resto", () => {
    const r = prepararSimulacion({ ...base(), turnos: [] }, YO, G, AHORA);
    const conAviso = pasoSimulacion(r.data, r.turnoId!, { tipo: "recogida", familiaId: "fam-1-1" }, AHORA);
    const limpio = limpiarSimulacionesAbiertas({ ...conAviso, turnos: [...conAviso.turnos, turno({ id: "real" })] });
    expect(limpio.turnos.map((t) => t.id)).toEqual(["real"]);
    expect(limpio.avisos).toHaveLength(0);
    const hecha = pasoSimulacion(pasoSimulacion(conAviso, r.turnoId!, { tipo: "llegada" }, AHORA), "x", { tipo: "llegada" }, AHORA);
    expect(limpiarSimulacionesAbiertas(hecha)).toBe(hecha); // completada: se conserva
  });
  it("progreso del viaje sin nombres de otras familias", () => {
    const r = prepararSimulacion({ ...base(), turnos: [] }, YO, G, AHORA);
    let d = r.data;
    const texto = () => progresoViaje(viajeSimulado(d, YO, r.turnoId!)!);
    expect(texto()).toMatch(/Saliendo/);
    d = pasoSimulacion(d, r.turnoId!, { tipo: "recogida", familiaId: "fam-1-1" }, AHORA);
    expect(texto()).toMatch(/^Parada 1 de 3 · recogida \d\d:\d\d$/);
    d = pasoSimulacion(d, r.turnoId!, { tipo: "recogida", familiaId: "fam-1-2" }, AHORA);
    expect(texto()).toMatch(/^Parada 2 de 3/);
    d = pasoSimulacion(d, r.turnoId!, { tipo: "recogida", familiaId: "fam-1-3" }, AHORA);
    expect(texto()).toBe("Camino del colegio…");
    d = pasoSimulacion(d, r.turnoId!, { tipo: "llegada" }, AHORA);
    expect(texto()).toMatch(/^Llegada \d\d:\d\d$/);
  });
  it("el conductor debe poder conducir; la vuelta sin familias da error", () => {
    const d = base();
    const sinCoche = { ...d, familias: d.familias.map((f) => (f.id === "fam-1-1" ? { ...f, coche: { tiene: false, plazasLibres: 0 } } : f)) };
    expect(marcarRecogido(sinCoche, YO, "t1", "fam-1-2", AHORA).error).toBe("Este viaje no está disponible.");
    const vacio = { ...base({ tramo: "vuelta" }), grupos: base().grupos.map((g) => (g.id === G ? { ...g, familiaIds: ["fam-1-1"] } : g)), familias: base().familias.map((f) => (f.id === "fam-1-1" ? { ...f, estado: "baja" as const } : f)) };
    expect(marcarRecogido(vacio, YO, "t1", "fam-1-1", AHORA).error).toBe("Este viaje no está disponible.");
  });
  it("no se simula un grupo de otro colegio", () => {
    const d = base();
    const raro = { ...d, grupos: d.grupos.map((g) => (g.id === G ? { ...g, colegioId: "colegio-sierraazul" } : g)) };
    expect(prepararSimulacion(raro, YO, G, AHORA).error).toBe("No puedes simular este trayecto.");
  });
});
