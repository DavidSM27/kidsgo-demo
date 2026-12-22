import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { grupoVisible, miembrosDeGrupo, proximoViaje, puedeConducir, recuentoViajes, turnosDeGrupo } from "./acceso";
import { actualizarEstados, anadirPunto, asignarConductor, editarHorarioGrupo, eliminarPunto, moverPunto, reordenarPunto, renombrarPunto, repartirSemana, responderSolicitud } from "./acciones";
import type { DemoData } from "./types";
import { diaDeFecha, lunesDeSemana, sumarDias } from "./fechas";

const LUNES = "2030-01-07"; // lunes
const D = (f: string, h = "00:00") => new Date(`${f}T${h}:00`);
const HOY = D("2029-12-31", "12:00");
const YO = "usr-fam-1-1";
const G = "grupo-1";
const IDS = ["fam-1-1", "fam-1-2", "fam-1-3"];

/** Seed sin turnos, para controlar el reparto. */
const limpio = (): DemoData => ({ ...crearSeed(), turnos: [], avisos: [], valoraciones: [] });
const turnosG = (d: ReturnType<typeof crearSeed>) => d.turnos.filter((t) => t.grupoId === G);

describe("fechas", () => {
  it("diaDeFecha, sumarDias y lunesDeSemana", () => {
    expect(diaDeFecha(LUNES)).toBe("lun");
    expect(diaDeFecha("2030-01-12")).toBeNull(); // sábado
    expect(diaDeFecha("2030-02-31")).toBeNull();
    expect(sumarDias("2030-01-30", 3)).toBe("2030-02-02");
    expect(lunesDeSemana(new Date(2030, 0, 12)).getDate()).toBe(14);
  });
});

describe("acceso a un trayecto", () => {
  const d = crearSeed();
  it("solo los miembros ven el grupo; ni otras familias, ni el admin, ni sin sesión", () => {
    expect(grupoVisible(d, YO, G)?.id).toBe(G);
    expect(grupoVisible(d, "usr-fam-1-5", G)).toBeNull();
    expect(grupoVisible(d, "usr-fam-2-1", G)).toBeNull();
    expect(grupoVisible(d, "usr-admin-1", G)).toBeNull();
    expect(grupoVisible(d, null, G)).toBeNull();
  });
  it("los hijos de otras familias solo se ven dentro del grupo", () => {
    const m = miembrosDeGrupo(d, YO, G);
    expect(m.map((x) => x.familia.id)).toEqual(IDS);
    expect(m[1].hijos.length).toBeGreaterThan(0);
    expect(miembrosDeGrupo(d, "usr-fam-1-5", G)).toEqual([]);
    expect(miembrosDeGrupo(d, "usr-admin-1", G)).toEqual([]);
  });
  it("turnos y recuento: vacíos para quien no es miembro", () => {
    expect(turnosDeGrupo(d, "usr-fam-1-5", G, d.semanaBase)).toEqual([]);
    expect(recuentoViajes(d, "usr-admin-1", G)).toEqual([]);
    expect(turnosDeGrupo(d, YO, G, d.semanaBase).length).toBe(10);
  });
  it("recuento: hechos y por hacer", () => {
    const r = recuentoViajes(d, YO, G);
    const hechos = turnosG(d).filter((t) => t.estado === "completado").length;
    expect(r.reduce((t, x) => t + x.completados, 0)).toBe(hechos);
    expect(r.reduce((t, x) => t + x.completados + x.pendientes, 0)).toBe(turnosG(d).length);
  });
  it("próximo viaje", () => {
    const v = proximoViaje(d, YO, G, new Date(2030, 0, 7, 7, 0));
    expect(v).toMatchObject({ fecha: LUNES, tramo: "ida", hora: "08:30", conductor: null });
    expect(proximoViaje(d, YO, G, new Date(2030, 0, 7, 9, 0))).toMatchObject({ fecha: LUNES, tramo: "vuelta" });
    expect(proximoViaje(d, "usr-fam-1-5", G, new Date())).toBeNull();
  });
});

describe("puedeConducir", () => {
  const d = crearSeed();
  const g = d.grupos[0];
  const f = (id: string) => d.familias.find((x) => x.id === id)!;
  it("miembros del seed pueden", () => expect(puedeConducir(d, f("fam-1-1"), g)).toEqual({ ok: true }));
  it("motivos legibles", () => {
    const sin = { ...f("fam-1-1"), verificaciones: { ...f("fam-1-1").verificaciones, identidad: "en_revision" as const } };
    expect(puedeConducir(d, sin, g).motivo).toBe("Falta verificar el perfil");
    expect(puedeConducir(d, { ...f("fam-1-1"), coche: { tiene: false, plazasLibres: 0 } }, g).motivo).toBe("No tiene coche");
    const ocupada = { ...f("fam-1-1"), coche: { tiene: true, plazasLibres: 0 } };
    expect(puedeConducir(d, ocupada, g).motivo).toMatch(/^Necesita \d+ plazas? y tiene 0$/);
    expect(puedeConducir(d, { ...f("fam-1-1"), estado: "baja" }, g).ok).toBe(false);
  });
});

describe("editarHorarioGrupo", () => {
  const h = { dias: ["lun", "mie"] as ("lun" | "mie")[], horaIda: "08:45", horaVuelta: "15:30" };
  it("valida y exige ser miembro", () => {
    const d = crearSeed();
    expect(editarHorarioGrupo(d, "usr-fam-1-5", G, h, HOY).data).toBe(d);
    expect(editarHorarioGrupo(d, "usr-admin-1", G, h, HOY).error).toBe("Solo las familias del grupo pueden cambiar este trayecto.");
    expect(editarHorarioGrupo(d, YO, G, { ...h, dias: [] }, HOY).error).toBe("Elige al menos un día.");
    expect(editarHorarioGrupo(d, YO, G, { ...h, horaIda: "25:00" }, HOY).error).toBe("Las horas no son válidas.");
    expect(editarHorarioGrupo(d, YO, G, { ...h, horaVuelta: "" }, HOY).error).toBe("Las horas no son válidas.");
  });
  it("al quitar días borra los turnos por hacer de esos días y conserva los hechos", () => {
    const d = limpio();
    const base = asignarConductor(asignarConductor(asignarConductor(d, YO, G, LUNES, "ida", "fam-1-1", HOY).data, YO, G, "2030-01-08", "ida", "fam-1-2", HOY).data, YO, G, "2030-01-09", "ida", "fam-1-3", HOY).data;
    const hecho = { ...base, turnos: base.turnos.map((t) => (t.fecha === "2030-01-08" ? { ...t, estado: "completado" as const } : t)) };
    const r = editarHorarioGrupo(hecho, YO, G, h, HOY).data;
    expect(r.grupos[0]).toMatchObject({ dias: ["lun", "mie"], horaIda: "08:45", horaVuelta: "15:30" });
    expect(turnosG(r).map((t) => t.fecha).sort()).toEqual([LUNES, "2030-01-08", "2030-01-09"]);
    expect(turnosG(r).some((t) => t.fecha === "2030-01-08")).toBe(true); // martes hecho: se conserva
    const sinHecho = editarHorarioGrupo(base, YO, G, { ...h, dias: ["lun"] }, HOY).data;
    expect(turnosG(sinHecho).map((t) => t.fecha)).toEqual([LUNES]);
  });
});

describe("asignarConductor", () => {
  const d = limpio();
  it("asigna, cambia y quita", () => {
    const a = asignarConductor(d, YO, G, LUNES, "ida", "fam-1-2", HOY);
    expect(turnosG(a.data)).toMatchObject([{ fecha: LUNES, tramo: "ida", conductorFamiliaId: "fam-1-2", estado: "pendiente" }]);
    const b = asignarConductor(a.data, YO, G, LUNES, "ida", "fam-1-3", HOY).data;
    expect(turnosG(b)).toHaveLength(1);
    expect(turnosG(b)[0].conductorFamiliaId).toBe("fam-1-3");
    expect(turnosG(asignarConductor(b, YO, G, LUNES, "ida", null, HOY).data)).toEqual([]);
  });
  it("rechaza no miembros, pasado, fin de semana, días fuera del grupo y familias ajenas", () => {
    expect(asignarConductor(d, "usr-fam-1-5", G, LUNES, "ida", "fam-1-5", HOY).data).toBe(d);
    expect(asignarConductor(d, "usr-admin-1", G, LUNES, "ida", "fam-1-1", HOY).error).toBe("Solo las familias del grupo pueden cambiar este trayecto.");
    expect(asignarConductor(d, YO, G, "2029-12-31", "ida", "fam-1-1", D("2030-01-07")).error).toBe("Ese viaje ya ha pasado.");
    expect(asignarConductor(d, YO, G, "2030-01-12", "ida", "fam-1-1", HOY).error).toBe("Ese día no es del trayecto.");
    expect(asignarConductor(d, YO, "grupo-2", LUNES, "ida", "fam-1-1", HOY).error).toBe("Solo las familias del grupo pueden cambiar este trayecto."); // no es su grupo
    expect(asignarConductor(d, YO, G, LUNES, "ida", "fam-1-5", HOY).error).toBe("Esa familia no está en el grupo.");
    const mar = { ...d, grupos: d.grupos.map((g) => (g.id === G ? { ...g, dias: ["lun" as const] } : g)) };
    expect(asignarConductor(mar, YO, G, "2030-01-08", "ida", "fam-1-1", HOY).error).toBe("Ese día no es del trayecto.");
  });
  it("no toca franjas hechas y exige que el conductor pueda", () => {
    const a = asignarConductor(d, YO, G, LUNES, "ida", "fam-1-2", HOY).data;
    const hecho = { ...a, turnos: a.turnos.map((t) => ({ ...t, estado: "completado" as const })) };
    expect(asignarConductor(hecho, YO, G, LUNES, "ida", "fam-1-3", HOY).data).toBe(hecho);
    expect(asignarConductor(hecho, YO, G, LUNES, "ida", null, HOY).error).toBe("Este viaje ya está hecho o en marcha.");
    const sinCoche = { ...d, familias: d.familias.map((f) => (f.id === "fam-1-3" ? { ...f, coche: { tiene: false, plazasLibres: 0 } } : f)) };
    expect(asignarConductor(sinCoche, YO, G, LUNES, "ida", "fam-1-3", HOY).error).toBe("No tiene coche");
  });
});

describe("repartirSemana", () => {
  const cuenta = (d: ReturnType<typeof crearSeed>) => IDS.map((id) => turnosG(d).filter((t) => t.conductorFamiliaId === id).length);
  it("sin historial: 10 franjas entre 3 con diferencia máxima 1", () => {
    const r = repartirSemana(limpio(), YO, G, LUNES, HOY);
    expect(r.asignados).toBe(10);
    const c = cuenta(r.data);
    expect(Math.max(...c) - Math.min(...c)).toBeLessThanOrEqual(1);
    expect(c.reduce((a, b) => a + b)).toBe(10);
  });
  it("con historial desigual compensa", () => {
    const d = limpio();
    const hechos = Array.from({ length: 4 }, (_, i) => ({ id: `h${i}`, grupoId: G, fecha: "2029-12-20", tramo: "ida" as const, conductorFamiliaId: "fam-1-1", estado: "completado" as const }));
    const r = repartirSemana({ ...d, turnos: hechos }, YO, G, LUNES, HOY).data;
    const nuevos = turnosG(r).filter((t) => t.estado === "pendiente");
    const por = (id: string) => nuevos.filter((t) => t.conductorFamiliaId === id).length;
    expect(por("fam-1-1")).toBeLessThan(por("fam-1-2"));
    const totales = IDS.map((id) => por(id) + (id === "fam-1-1" ? 4 : 0));
    expect(Math.max(...totales) - Math.min(...totales)).toBeLessThanOrEqual(1);
  });
  it("sustituye las pendientes, respeta las hechas y las pasadas", () => {
    const d = limpio();
    const previo = asignarConductor(d, YO, G, LUNES, "ida", "fam-1-1", HOY).data;
    const hecho = { ...previo, turnos: [...previo.turnos, { id: "x", grupoId: G, fecha: "2030-01-08", tramo: "ida" as const, conductorFamiliaId: "fam-1-3", estado: "completado" as const }] };
    const r = repartirSemana(hecho, YO, G, LUNES, D("2030-01-09"));
    expect(r.asignados).toBe(6); // mié, jue, vie × 2
    const t = turnosG(r.data);
    expect(t.find((x) => x.id === "x")?.conductorFamiliaId).toBe("fam-1-3");
    expect(t.some((x) => x.fecha === LUNES)).toBe(true); // lunes pasado: intacto
    expect(new Set(t.map((x) => `${x.fecha}${x.tramo}`)).size).toBe(t.length);
  });
  it("errores: no miembro y nadie puede conducir", () => {
    const d = limpio();
    expect(repartirSemana(d, "usr-fam-1-5", G, LUNES, HOY).data).toBe(d);
    const nadie = { ...d, familias: d.familias.map((f) => (IDS.includes(f.id) ? { ...f, coche: { tiene: false, plazasLibres: 0 } } : f)) };
    expect(repartirSemana(nadie, YO, G, LUNES, HOY).error).toBe("Ninguna familia del grupo puede conducir ahora mismo.");
  });
});

describe("puntos de recogida", () => {
  const d = crearSeed();
  const ids = (x: typeof d) => x.grupos[0].puntos.map((p) => p.id);
  it("exigen ser miembro del grupo", () => {
    const p = d.grupos[0].puntos[0].id;
    for (const u of ["usr-fam-1-5", "usr-admin-1", "usr-fam-2-1"]) {
      expect(anadirPunto(d, u, G, { nombre: "X", ubicacion: { lat: 40.6, lng: -4 } }).data).toBe(d);
      expect(moverPunto(d, u, G, p, { lat: 40.6, lng: -4 }).data).toBe(d);
      expect(renombrarPunto(d, u, G, p, "X").data).toBe(d);
      expect(eliminarPunto(d, u, G, p).data).toBe(d);
      expect(reordenarPunto(d, u, G, p, "abajo").data).toBe(d);
    }
  });
  it("añadir y mover aproximan la ubicación", () => {
    const a = anadirPunto(d, YO, G, { nombre: "  Parada  ", ubicacion: { lat: 40.63412, lng: -4.00537 } }).data;
    const nuevo = a.grupos[0].puntos.at(-1)!;
    expect(nuevo).toMatchObject({ nombre: "Parada", ubicacion: { lat: 40.634, lng: -4.006 } });
    const m = moverPunto(a, YO, G, nuevo.id, { lat: 40.61111, lng: -4.01111 }).data;
    expect(m.grupos[0].puntos.at(-1)!.ubicacion).toEqual({ lat: 40.612, lng: -4.012 });
    expect(anadirPunto(d, YO, G, { nombre: " ", ubicacion: { lat: 40, lng: -4 } }).error).toBe("Escribe un nombre para el punto.");
    expect(moverPunto(d, YO, G, "nope", { lat: 40, lng: -4 }).error).toBe("Ese punto ya no existe.");
  });
  it("renombrar, eliminar y reordenar", () => {
    const [p1, p2, p3] = ids(d);
    expect(renombrarPunto(d, YO, G, p1, "Plaza").data.grupos[0].puntos[0].nombre).toBe("Plaza");
    expect(renombrarPunto(d, YO, G, p1, " ").error).toBe("Escribe un nombre para el punto.");
    expect(ids(eliminarPunto(d, YO, G, p2).data)).toEqual([p1, p3]);
    expect(ids(reordenarPunto(d, YO, G, p1, "abajo").data)).toEqual([p2, p1, p3]);
    expect(ids(reordenarPunto(d, YO, G, p3, "arriba").data)).toEqual([p1, p3, p2]);
    expect(ids(reordenarPunto(d, YO, G, p1, "arriba").data)).toEqual([p1, p2, p3]);
  });
});

describe("franjas pasadas por fecha y hora", () => {
  it("creado el lunes 07:00 y abierto el miércoles, el lunes queda completado", () => {
    const base = limpio();
    const a = asignarConductor(asignarConductor(base, YO, G, LUNES, "ida", "fam-1-1", D(LUNES, "07:00")).data, YO, G, LUNES, "vuelta", "fam-1-2", D(LUNES, "07:00")).data;
    const con = asignarConductor(a, YO, G, "2030-01-10", "ida", "fam-1-3", D(LUNES, "07:00")).data;
    expect(actualizarEstados(con, D(LUNES, "07:00"))).toBe(con); // nada ha pasado aún
    const r = actualizarEstados(con, D("2030-01-09", "10:00"));
    expect(turnosG(r).map((t) => t.estado)).toEqual(["completado", "completado", "pendiente"]);
    expect(actualizarEstados(r, D("2030-01-09", "10:00"))).toBe(r);
  });
  it("miércoles 20:00: repartir no toca las franjas de ese día", () => {
    const a = asignarConductor(asignarConductor(limpio(), YO, G, "2030-01-09", "ida", "fam-1-3", HOY).data, YO, G, "2030-01-09", "vuelta", "fam-1-3", HOY).data;
    const r = repartirSemana(a, YO, G, LUNES, D("2030-01-09", "20:00"));
    expect(r.asignados).toBe(4); // jueves y viernes
    const mie = turnosG(r.data).filter((t) => t.fecha === "2030-01-09");
    expect(mie.map((t) => t.conductorFamiliaId)).toEqual(["fam-1-3", "fam-1-3"]);
    expect(turnosG(r.data).some((t) => t.fecha < "2030-01-09")).toBe(false);
  });
  it("martes 15:40: la ida de las 08:30 no es editable y la vuelta sí", () => {
    const d = limpio();
    expect(asignarConductor(d, YO, G, "2030-01-08", "ida", "fam-1-1", D("2030-01-08", "15:40")).error).toBe("Ese viaje ya ha pasado.");
    expect(asignarConductor(d, YO, G, "2030-01-08", "vuelta", "fam-1-1", D("2030-01-08", "15:40")).error).toBeUndefined();
  });
});

describe("reparto entre semanas", () => {
  it("4 semanas seguidas con 3 conductores: diferencia total ≤1", () => {
    let d = limpio();
    for (let i = 0; i < 4; i++) d = repartirSemana(d, YO, G, sumarDias(LUNES, 7 * i), HOY).data;
    const c = IDS.map((id) => turnosG(d).filter((t) => t.conductorFamiliaId === id).length);
    expect(c.reduce((a, b) => a + b)).toBe(40);
    expect(Math.max(...c) - Math.min(...c)).toBeLessThanOrEqual(1);
  });
  it("prefiere a quien no tiene ya el otro viaje del día", () => {
    const d = repartirSemana(limpio(), YO, G, LUNES, HOY).data;
    const mismoDia = turnosG(d).filter((t) => t.tramo === "ida").filter((t) => turnosG(d).find((v) => v.fecha === t.fecha && v.tramo === "vuelta")?.conductorFamiliaId === t.conductorFamiliaId);
    expect(mismoDia.length).toBeLessThanOrEqual(1);
  });
});

describe("conductores que dejan de poder conducir", () => {
  it("al aceptar la invitación sol-2 se borran sus turnos por hacer y se conservan los demás", () => {
    const d = crearSeed();
    const hijos1 = d.familias.find((f) => f.id === "fam-1-1")!.hijos.length;
    const hijos5 = d.familias.find((f) => f.id === "fam-1-5")!.hijos.length;
    d.familias = d.familias.map((f) => (f.id === "fam-1-4" ? { ...f, coche: { tiene: true, plazasLibres: hijos5 } } : f.id === "fam-1-5" ? { ...f, coche: { tiene: true, plazasLibres: 99 } } : f));
    const t = (id: string, c: string) => ({ id, grupoId: "grupo-2", fecha: "2030-01-07", tramo: "ida" as const, conductorFamiliaId: c, estado: "pendiente" as const });
    d.turnos = [...d.turnos, t("x4", "fam-1-4"), { ...t("x5", "fam-1-5"), tramo: "vuelta" as const }, { ...t("x4h", "fam-1-4"), fecha: "2029-12-24", estado: "completado" as const }];
    expect(hijos1).toBeGreaterThan(0);
    const r = responderSolicitud(d, "usr-fam-1-1", "sol-2", true, HOY);
    expect(r.error).toBeUndefined();
    const ids = r.data.turnos.map((x) => x.id);
    expect(ids).not.toContain("x4");
    expect(ids).toContain("x5");
    expect(ids).toContain("x4h"); // los hechos no se tocan
  });
  it("el próximo viaje con un conductor inapto lo marca y lo trata como sin conductor", () => {
    const d = limpio();
    const a = asignarConductor(d, YO, G, LUNES, "ida", "fam-1-2", HOY).data;
    const roto = { ...a, familias: a.familias.map((f) => (f.id === "fam-1-2" ? { ...f, coche: { tiene: false, plazasLibres: 0 } } : f)) };
    const v = proximoViaje(roto, YO, G, D(LUNES, "07:00"))!;
    expect(v.conductor).toBeNull();
    expect(v.inapto?.id).toBe("fam-1-2");
  });
});

describe("editarHorarioGrupo: casos límite", () => {
  const h = { dias: ["lun", "mar", "mie", "jue", "vie"] as ("lun" | "mar" | "mie" | "jue" | "vie")[], horaIda: "08:30", horaVuelta: "16:00" };
  it("rechaza vuelta no posterior a la ida", () => {
    const d = crearSeed();
    expect(editarHorarioGrupo(d, YO, G, { ...h, horaVuelta: "08:30" }, HOY).error).toBe("La hora de vuelta debe ser posterior a la de ida.");
    expect(editarHorarioGrupo(d, YO, G, { ...h, horaIda: "17:00" }, HOY).error).toBe("La hora de vuelta debe ser posterior a la de ida.");
  });
  it("rechaza quitar un día con un viaje en curso", () => {
    const d = limpio();
    const a = asignarConductor(d, YO, G, "2030-01-08", "ida", "fam-1-1", HOY).data;
    const curso = { ...a, turnos: a.turnos.map((t) => ({ ...t, estado: "en_curso" as const })) };
    expect(editarHorarioGrupo(curso, YO, G, { ...h, dias: ["lun", "mie"] }, HOY).error).toBe("Hay un viaje en curso ese día.");
    expect(editarHorarioGrupo(curso, YO, G, h, HOY).error).toBeUndefined();
  });
});
