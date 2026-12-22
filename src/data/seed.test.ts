import { describe, expect, it } from "vitest";
import { diasCompatibles } from "@/lib/emparejar";
import { fechaLocal, leerFecha, lunesDeSemana, sumarDias } from "@/lib/fechas";
import { alinearSemana, crearSeed, datosDelSeed } from "./seed";

describe("alinearSemana", () => {
  it("no cambia nada en la misma semana", () => {
    const d = crearSeed();
    expect(alinearSemana(d, new Date())).toBe(d);
  });
  it("desplaza fechas semanas enteras y conserva ids; recalcula estados", () => {
    const d = crearSeed();
    d.turnos[0].estado = "en_curso";
    const en3 = new Date();
    en3.setDate(en3.getDate() + 21);
    const r = alinearSemana(d, en3);
    expect(r.turnos).toHaveLength(d.turnos.length);
    expect(r.turnos[0].id).toBe(d.turnos[0].id);
    const dif = (a: string, b: string) => Math.round((Date.parse(a.slice(0, 10)) - Date.parse(b.slice(0, 10))) / 86400000);
    expect(dif(r.turnos[0].fecha, d.turnos[0].fecha)).toBe(21);
    expect(dif(r.mensajes[0].fecha, d.mensajes[0].fecha)).toBe(21);
    expect(new Date(r.semanaBase + "T00:00").getDay()).toBe(1);
    // El seed incluye la semana anterior: tras 3 semanas, la mitad del histórico sigue siendo pasado y la otra es futura.
    expect(r.turnos.filter((t) => t.fecha >= fechaLocal(en3)).every((t) => t.estado === "pendiente")).toBe(true);
    expect(r.turnos.filter((t) => t.fecha < fechaLocal(en3)).every((t) => t.estado === "completado")).toBe(true);
    expect(alinearSemana(r, en3)).toBe(r);
  });
  it("un turno completado del miércoles, desplazado una semana y visto un martes, queda pendiente y sin valoraciones", () => {
    const d = crearSeed();
    const lunes = leerFecha(d.semanaBase);
    const mie = sumarDias(d.semanaBase, 2);
    const turno = d.turnos.find((t) => t.fecha === mie && t.grupoId === "grupo-1")!;
    turno.estado = "completado";
    d.valoraciones.push({ id: "vx", deFamiliaId: "fam-1-2", aFamiliaId: turno.conductorFamiliaId, grupoId: "grupo-1", turnoId: turno.id, estrellas: 5, comentario: "", fecha: new Date().toISOString() });
    d.avisos.push({ id: "ax", grupoId: "grupo-1", turnoId: turno.id, tipo: "recogido", fecha: new Date().toISOString(), texto: "x" });
    const martes = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 8, 10, 0);
    const r = alinearSemana(d, martes);
    expect(r.turnos.find((t) => t.id === turno.id)).toMatchObject({ fecha: sumarDias(mie, 7), estado: "pendiente" });
    expect(r.valoraciones.some((v) => v.turnoId === turno.id)).toBe(false);
    expect(r.avisos.some((a) => a.turnoId === turno.id)).toBe(false);
  });
});

describe("lunesDeSemana", () => {
  it("en fin de semana salta al lunes siguiente", () => {
    expect(lunesDeSemana(new Date(2026, 11, 12)).getDate()).toBe(14); // sábado
    expect(lunesDeSemana(new Date(2026, 11, 13)).getDate()).toBe(14); // domingo
    expect(lunesDeSemana(new Date(2026, 11, 16)).getDate()).toBe(14); // miércoles
  });
});

describe("fechas-hora", () => {
  it("avisos, valoraciones y mensajes en ISO con zona", () => {
    const d = crearSeed();
    for (const x of [...d.avisos, ...d.valoraciones, ...d.mensajes]) expect(x.fecha).toMatch(/Z$/);
  });
});

describe("Sergio Ortega Blanco (fam-1-1)", () => {
  it("su grupo tiene semana con hechos y pendientes (salvo lunes o fin de semana), ruta y conductores", () => {
    const d = crearSeed();
    const g = d.grupos.find((x) => x.familiaIds.includes("fam-1-1"))!;
    expect(g.puntos.length).toBeGreaterThanOrEqual(2);
    expect(d.turnos.filter((t) => t.grupoId === g.id && t.estado === "completado").length).toBeGreaterThan(0);
    expect(d.turnos.filter((t) => t.grupoId === g.id && t.estado === "pendiente").length).toBeGreaterThan(0);
  });
})

describe("plazas", () => {
  it("cada miembro con coche tiene plazas para los hijos del resto del grupo", () => {
    const d = crearSeed();
    for (const g of d.grupos) {
      const fams = g.familiaIds.map((id) => d.familias.find((f) => f.id === id)!);
      for (const f of fams) {
        const otros = fams.filter((o) => o !== f).reduce((t, o) => t + o.hijos.length, 0);
        if (f.coche.tiene) expect(f.coche.plazasLibres).toBeGreaterThanOrEqual(otros);
      }
    }
  });
});

describe("casas y solicitudes del seed", () => {
  it("no hay dos familias del mismo colegio en el mismo punto", () => {
    const d = crearSeed();
    const claves = d.familias.map((f) => `${f.colegioId}|${f.casa.lat},${f.casa.lng}`);
    expect(new Set(claves).size).toBe(claves.length);
  });
  it("la primera solicitud recibida de fam-1-1 viene de una familia con días compatibles", () => {
    const d = crearSeed();
    const s = d.solicitudes.find((x) => x.aFamiliaId === "fam-1-1")!;
    const f = (id: string) => d.familias.find((x) => x.id === id)!;
    expect(diasCompatibles(f("fam-1-1"), f(s.deFamiliaId)).length).toBeGreaterThan(0);
  });
});

describe("alinearSemana con datos compartidos (soloIds)", () => {
  const en3Semanas = () => {
    const d = new Date();
    d.setDate(d.getDate() + 21);
    return d;
  };
  it("desplaza lo del seed y no toca lo que crean las personas", () => {
    const d = crearSeed();
    const hechoId = d.turnos.find((t) => t.estado === "completado")!.id;
    const msg = { id: "msg-user", conversacionId: "grupo:grupo-1", autorFamiliaId: "fam-1-1", texto: "hola", fecha: new Date().toISOString() };
    const val = { id: "val-user", deFamiliaId: "fam-1-2", aFamiliaId: "fam-1-1", grupoId: "grupo-1", turnoId: hechoId, estrellas: 5 as const, comentario: "ok", fecha: new Date().toISOString() };
    const turnoUsuario = { id: "turno-user", grupoId: "grupo-1", fecha: fechaLocal(new Date()), tramo: "ida" as const, conductorFamiliaId: "fam-1-1", estado: "en_curso" as const };
    const aviso = { id: "aviso-user", grupoId: "grupo-1", turnoId: "turno-user", tipo: "recogido" as const, fecha: new Date().toISOString(), texto: "x" };
    const base = { ...d, mensajes: [...d.mensajes, msg], valoraciones: [...d.valoraciones, val], turnos: [...d.turnos, turnoUsuario], avisos: [...d.avisos, aviso] };
    const r = alinearSemana(base, en3Semanas(), datosDelSeed().elementos);
    expect(r.mensajes.find((m) => m.id === "msg-user")).toBe(msg);
    expect(r.valoraciones.find((v) => v.id === "val-user")).toBe(val);
    expect(r.turnos.find((t) => t.id === "turno-user")).toBe(turnoUsuario);
    expect(r.avisos.find((a) => a.id === "aviso-user")).toBe(aviso);
    const antes = d.turnos.find((t) => t.id === hechoId)!;
    const despues = r.turnos.find((t) => t.id === hechoId)!;
    expect(Math.round((Date.parse(despues.fecha) - Date.parse(antes.fecha)) / 86400000)).toBe(21);
    expect(r.mensajes.find((m) => m.id === d.mensajes[0].id)!.fecha).not.toBe(d.mensajes[0].fecha);
  });
  it("los ids del seed no dependen del día en que se crea", () => {
    const ids = (d: Date) => new Set(crearSeed(d).turnos.map((t) => t.id));
    const lunes = ids(new Date(2026, 0, 5, 12));
    for (let i = 1; i < 7; i++) expect(ids(new Date(2026, 0, 5 + i, 12))).toEqual(lunes);
    const elementos = datosDelSeed().elementos;
    for (let i = 0; i < 7; i++) {
      const d = crearSeed(new Date(2026, 0, 5 + i, 12));
      for (const x of [...d.turnos, ...d.avisos, ...d.valoraciones, ...d.mensajes]) expect(elementos.has(x.id)).toBe(true);
    }
  });
});

describe("viajes de hoy dados por hechos", () => {
  it("al completarse solos tienen sus avisos de recogida y llegada", async () => {
    const { actualizarEstados } = await import("@/lib/acciones");
    const lunes = new Date(2026, 11, 21, 7, 0);
    const d = crearSeed(lunes);
    const hoy = fechaLocal(lunes);
    const id = d.turnos.find((t) => t.fecha === hoy && t.tramo === "ida" && t.grupoId === "grupo-1")!.id;
    expect(d.avisos.some((a) => a.turnoId === id)).toBe(false);
    const r = actualizarEstados(d, new Date(2026, 11, 21, 20, 0));
    expect(r.turnos.find((t) => t.id === id)!.estado).toBe("completado");
    expect(r.avisos.filter((a) => a.turnoId === id).map((a) => a.tipo)).toContain("llegada_colegio");
  });
});

describe("nombres de los hijos", () => {
  it("no se repiten dentro de un mismo colegio", () => {
    const d = crearSeed(new Date(2026, 11, 21));
    for (const c of d.colegios) {
      const nombres = d.familias.filter((f) => f.colegioId === c.id).flatMap((f) => f.hijos.map((h) => h.nombre));
      expect(new Set(nombres).size).toBe(nombres.length);
    }
  });
});
