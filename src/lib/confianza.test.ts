import { describe, expect, it } from "vitest";
import { alinearSemana, crearSeed } from "@/data/seed";
import { fechaLocal, sumarDias } from "./fechas";
import { comentariosRecientes, miValoracion, puedeValorar, resumenValoraciones, revisarVerificacion, solicitarVerificacion, valorar, verificacionesPendientes, viajesPorValorar } from "./confianza";

const familia = (d: ReturnType<typeof crearSeed>, id: string) => d.familias.find((f) => f.id === id)!;

describe("solicitarVerificacion", () => {
  it("la propia familia validada pasa de no_enviado a en_revision", () => {
    const d = crearSeed();
    familia(d, "fam-1-1").verificaciones.identidad = "no_enviado";
    const r = solicitarVerificacion(d, "usr-fam-1-1", "identidad");
    expect(familia(r, "fam-1-1").verificaciones.identidad).toBe("en_revision");
  });
  it("no cambia si ya está en revisión o verificado, ni sin sesión, ni siendo admin o no validada", () => {
    const d = crearSeed();
    expect(solicitarVerificacion(d, "usr-fam-1-1", "identidad")).toBe(d); // verificado
    expect(solicitarVerificacion(d, "usr-fam-1-10", "identidad")).toBe(d); // ya en revisión
    expect(solicitarVerificacion(d, null, "identidad")).toBe(d);
    expect(solicitarVerificacion(d, "usr-admin-1", "identidad")).toBe(d);
    expect(solicitarVerificacion(d, "usr-fam-1-14", "identidad")).toBe(d); // pendiente de validar
    expect(solicitarVerificacion(d, "usr-fam-1-1", "otro" as never)).toBe(d);
  });
  it("vehículo solo con coche", () => {
    const d = crearSeed();
    const f = familia(d, "fam-1-1");
    f.verificaciones.vehiculo = "no_enviado";
    f.coche = { tiene: false, plazasLibres: 0 };
    expect(solicitarVerificacion(d, "usr-fam-1-1", "vehiculo")).toBe(d);
    f.coche = { tiene: true, plazasLibres: 2 };
    expect(familia(solicitarVerificacion(d, "usr-fam-1-1", "vehiculo"), "fam-1-1").verificaciones.vehiculo).toBe("en_revision");
  });
});

describe("revisarVerificacion", () => {
  it("el admin aprueba o rechaza desde en_revision", () => {
    const d = crearSeed();
    expect(familia(revisarVerificacion(d, "usr-admin-1", "fam-1-10", "identidad", true), "fam-1-10").verificaciones.identidad).toBe("verificado");
    expect(familia(revisarVerificacion(d, "usr-admin-1", "fam-1-10", "identidad", false), "fam-1-10").verificaciones.identidad).toBe("no_enviado");
  });
  it("no actúa: admin de otro colegio, familia, sin sesión, familia de otro colegio", () => {
    const d = crearSeed();
    expect(revisarVerificacion(d, "usr-admin-2", "fam-1-10", "identidad", true)).toBe(d);
    expect(revisarVerificacion(d, "usr-fam-1-1", "fam-1-10", "identidad", true)).toBe(d);
    expect(revisarVerificacion(d, "usr-fam-1-10", "fam-1-10", "identidad", true)).toBe(d);
    expect(revisarVerificacion(d, null, "fam-1-10", "identidad", true)).toBe(d);
    expect(revisarVerificacion(d, "usr-admin-1", "fam-2-1", "identidad", true)).toBe(d);
  });
  it("no actúa desde no_enviado ni desde verificado, ni en familias no validadas", () => {
    const d = crearSeed();
    familia(d, "fam-1-10").verificaciones.certificado = "no_enviado";
    expect(revisarVerificacion(d, "usr-admin-1", "fam-1-10", "certificado", true)).toBe(d);
    expect(revisarVerificacion(d, "usr-admin-1", "fam-1-1", "identidad", false)).toBe(d); // verificado
    familia(d, "fam-1-14").verificaciones.identidad = "en_revision";
    expect(revisarVerificacion(d, "usr-admin-1", "fam-1-14", "identidad", true)).toBe(d);
  });
});

describe("verificacionesPendientes", () => {
  it("solo admin; familias validadas de su colegio con los tipos en revisión", () => {
    const d = crearSeed();
    const p = verificacionesPendientes(d, "usr-admin-1");
    expect(p.map((x) => x.familia.id)).toEqual(["fam-1-10", "fam-1-11", "fam-1-12"]);
    expect(p.find((x) => x.familia.id === "fam-1-11")!.tipos).toEqual(["identidad"]);
    expect(verificacionesPendientes(d, "usr-fam-1-1")).toEqual([]);
    expect(verificacionesPendientes(d, "usr-admin-2").every((x) => x.familia.colegioId === d.colegios[1].id)).toBe(true);
    expect(verificacionesPendientes(d, null)).toEqual([]);
    familia(d, "fam-1-11").estado = "baja";
    expect(verificacionesPendientes(d, "usr-admin-1").map((x) => x.familia.id)).not.toContain("fam-1-11");
  });
});

/** Seed con un turno completado de grupo-1 conducido por fam-1-2 (yo = fam-1-1). */
function conTurno() {
  const d = crearSeed();
  d.valoraciones = [];
  const t = d.turnos.find((x) => x.grupoId === "grupo-1" && x.conductorFamiliaId === "fam-1-2")!;
  t.estado = "completado";
  t.fecha = sumarDias(fechaLocal(new Date()), -1);
  return { d, t };
}

describe("valorar", () => {
  it("crea la valoración al conductor", () => {
    const { d, t } = conTurno();
    const r = valorar(d, "usr-fam-1-1", t.id, 4, "  Muy bien  ");
    expect(r.error).toBeUndefined();
    expect(r.data.valoraciones).toHaveLength(1);
    expect(r.data.valoraciones[0]).toMatchObject({ deFamiliaId: "fam-1-1", aFamiliaId: "fam-1-2", grupoId: "grupo-1", turnoId: t.id, estrellas: 4, comentario: "Muy bien" });
    expect(miValoracion(r.data, "usr-fam-1-1", t.id)).toBe(4);
  });
  it("comentario opcional", () => {
    const { d, t } = conTurno();
    expect(valorar(d, "usr-fam-1-1", t.id, 5, "").error).toBeUndefined();
  });
  it("rechaza turno no completado", () => {
    const { d, t } = conTurno();
    t.estado = "pendiente";
    expect(valorar(d, "usr-fam-1-1", t.id, 5, "").error).toBe("Solo se pueden valorar viajes ya completados.");
  });
  it("rechaza que el conductor se valore a sí mismo", () => {
    const { d, t } = conTurno();
    expect(valorar(d, "usr-fam-1-2", t.id, 5, "").error).toBe("No puedes valorar tu propio viaje.");
  });
  it("rechaza doble valoración", () => {
    const { d, t } = conTurno();
    const r = valorar(d, "usr-fam-1-1", t.id, 5, "");
    const r2 = valorar(r.data, "usr-fam-1-1", t.id, 1, "");
    expect(r2.error).toBe("Ya has valorado este viaje.");
    expect(r2.data.valoraciones).toHaveLength(1);
  });
  it("rechaza estrellas fuera de rango o no enteras", () => {
    const { d, t } = conTurno();
    for (const e of [0, 6, -1, 2.5, NaN]) expect(valorar(d, "usr-fam-1-1", t.id, e, "").error).toBe("Elige de 1 a 5 estrellas.");
  });
  it("rechaza comentarios de más de 140 caracteres (tras recortar)", () => {
    const { d, t } = conTurno();
    expect(valorar(d, "usr-fam-1-1", t.id, 5, "x".repeat(141)).error).toBe("El comentario no puede pasar de 140 caracteres.");
    expect(valorar(d, "usr-fam-1-1", t.id, 5, `  ${"x".repeat(140)}  `).error).toBeUndefined();
  });
  it("rechaza no miembros, admin, sin sesión y turnos inexistentes", () => {
    const { d, t } = conTurno();
    expect(valorar(d, "usr-fam-1-4", t.id, 5, "").error).toBe("No puedes valorar este viaje."); // otro grupo
    expect(valorar(d, "usr-fam-2-1", t.id, 5, "").error).toBe("No puedes valorar este viaje."); // otro colegio
    expect(valorar(d, "usr-admin-1", t.id, 5, "").error).toBe("No puedes valorar este viaje.");
    expect(valorar(d, null, t.id, 5, "").error).toBe("No puedes valorar este viaje.");
    expect(valorar(d, "usr-fam-1-1", "no-existe", 5, "").error).toBe("No puedes valorar este viaje.");
  });
  it("rechaza si quien valora ya no está validada", () => {
    const { d, t } = conTurno();
    familia(d, "fam-1-1").estado = "baja";
    expect(valorar(d, "usr-fam-1-1", t.id, 5, "").error).toBe("No puedes valorar este viaje.");
  });
});

describe("viajesPorValorar", () => {
  it("lista completados recientes de mis grupos que no conduje ni valoré", () => {
    const { d, t } = conTurno();
    const ahora = new Date();
    const lista = viajesPorValorar(d, "usr-fam-1-1", ahora);
    expect(lista.find((v) => v.turnoId === t.id)).toMatchObject({ fecha: t.fecha, tramo: t.tramo, grupo: { id: "grupo-1" }, conductor: expect.any(String) });
    expect(lista.every((v) => d.turnos.find((x) => x.id === v.turnoId)!.conductorFamiliaId !== "fam-1-1")).toBe(true);
    const r = valorar(d, "usr-fam-1-1", t.id, 5, "");
    expect(viajesPorValorar(r.data, "usr-fam-1-1", ahora).some((v) => v.turnoId === t.id)).toBe(false);
  });
  it("ignora viajes de hace más de 14 días", () => {
    const { d, t } = conTurno();
    t.fecha = sumarDias(fechaLocal(new Date()), -15);
    expect(viajesPorValorar(d, "usr-fam-1-1", new Date()).some((v) => v.turnoId === t.id)).toBe(false);
  });
  it("vacío para admin, sin sesión y no validadas", () => {
    const { d } = conTurno();
    expect(viajesPorValorar(d, "usr-admin-1", new Date())).toEqual([]);
    expect(viajesPorValorar(d, null, new Date())).toEqual([]);
    expect(viajesPorValorar(d, "usr-fam-1-14", new Date())).toEqual([]);
  });
  it("Sergio (fam-1-1) entra con al menos 2 viajes por valorar en un día laborable con viajes recientes", () => {
    // Fijo la fecha para no depender del día en que se ejecuten los tests: miércoles de la semana del seed.
    const d = crearSeed();
    const ahora = new Date(`${sumarDias(d.semanaBase, 2)}T12:00:00`);
    const f = alinearSemana(d, ahora);
    expect(viajesPorValorar(f, "usr-fam-1-1", ahora).length).toBeGreaterThanOrEqual(2);
  });
});

describe("resumenValoraciones", () => {
  it("combina el historial previo con las valoraciones del array", () => {
    const { d, t } = conTurno();
    const f = familia(d, "fam-1-2");
    f.valoracionMedia = 4;
    f.numValoraciones = 3;
    expect(resumenValoraciones(d, "fam-1-2")).toEqual({ media: 4, num: 3 });
    const r = valorar(d, "usr-fam-1-1", t.id, 5, "");
    expect(resumenValoraciones(r.data, "fam-1-2")).toEqual({ media: (4 * 3 + 5) / 4, num: 4 });
  });
  it("sin historial ni valoraciones: 0; sin historial usa solo las nuevas", () => {
    const { d, t } = conTurno();
    const f = familia(d, "fam-1-2");
    f.valoracionMedia = 4.5; // sin num: se ignora
    f.numValoraciones = 0;
    expect(resumenValoraciones(d, "fam-1-2")).toEqual({ media: 0, num: 0 });
    expect(resumenValoraciones(valorar(d, "usr-fam-1-1", t.id, 3, "").data, "fam-1-2")).toEqual({ media: 3, num: 1 });
    expect(resumenValoraciones(d, "no-existe")).toEqual({ media: 0, num: 0 });
  });
  it("sigue siendo coherente tras alinearSemana (se borran valoraciones de turnos no completados)", () => {
    const d = crearSeed();
    const antes = resumenValoraciones(d, "fam-1-2");
    const lunes = new Date(`${d.semanaBase}T12:00:00`);
    const martes = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 8, 10);
    const r = alinearSemana(d, martes);
    const despues = resumenValoraciones(r, "fam-1-2");
    const propias = r.valoraciones.filter((v) => v.aFamiliaId === "fam-1-2");
    const previas = familia(r, "fam-1-2").numValoraciones;
    expect(despues.num).toBe(previas + propias.length);
    expect(despues.num).toBeLessThanOrEqual(antes.num);
  });
});

describe("comentariosRecientes", () => {
  it("solo para quien comparte grupo; las últimas n con comentario, con autor corto", () => {
    const { d, t } = conTurno();
    const r = valorar(d, "usr-fam-1-1", t.id, 4, "Genial").data;
    const c = comentariosRecientes(r, "usr-fam-1-3", "fam-1-2", 2);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ estrellas: 4, comentario: "Genial" });
    expect(c[0].autor.split(" ").length).toBeLessThanOrEqual(2);
    expect(comentariosRecientes(r, "usr-fam-1-4", "fam-1-2", 2)).toEqual([]); // otro grupo
    expect(comentariosRecientes(r, "usr-admin-1", "fam-1-2", 2)).toEqual([]);
    expect(comentariosRecientes(r, null, "fam-1-2", 2)).toEqual([]);
  });
  it("ignora valoraciones sin comentario y respeta n", () => {
    const { d, t } = conTurno();
    const sin = valorar(d, "usr-fam-1-1", t.id, 5, "   ").data;
    expect(comentariosRecientes(sin, "usr-fam-1-3", "fam-1-2", 2)).toEqual([]);
    expect(comentariosRecientes(sin, "usr-fam-1-3", "fam-1-2", 0)).toEqual([]);
  });
});

describe("puedeValorar", () => {
  it("coincide con las reglas", () => {
    const { d, t } = conTurno();
    expect(puedeValorar(d, "usr-fam-1-1", t.id)).toBe(true);
    expect(puedeValorar(d, "usr-fam-1-2", t.id)).toBe(false);
    expect(puedeValorar(d, "usr-fam-1-4", t.id)).toBe(false);
  });
});
