import { describe, expect, it } from "vitest";
import { crearSeed, SEED_VERSION } from "@/data/seed";
import { ErrorConfig } from "./db";
import { dbFalsa } from "./dbFalsa";
import { ErrorConflicto, leer, mutar, sinSimulacionesViejas } from "./estado";
import { fechaLocal, sumarDias } from "@/lib/fechas";

const ahora = new Date();

describe("leer", () => {
  it("crea y guarda el seed si no existe", async () => {
    const db = dbFalsa();
    const r = await leer(ahora, db);
    expect(r.version).toBe(1);
    expect(db.doc?.data.seedVersion).toBe(SEED_VERSION);
    expect(db.guardados).toBe(1);
  });
  it("sustituye un documento de otra versión del seed", async () => {
    const viejo = { ...crearSeed(), seedVersion: SEED_VERSION - 1 };
    const db = dbFalsa({ data: viejo, version: 7 });
    expect((await leer(ahora, db)).version).toBe(8);
    expect(db.doc?.data.seedVersion).toBe(SEED_VERSION);
  });
  it("un documento de un seed más nuevo no se pisa: error de configuración", async () => {
    const nuevo = { ...crearSeed(), seedVersion: SEED_VERSION + 1 };
    const db = dbFalsa({ data: nuevo, version: 9 });
    await expect(leer(ahora, db)).rejects.toBeInstanceOf(ErrorConfig);
    await expect(leer(ahora, db)).rejects.toThrow("Despliegue antiguo");
    expect(db.guardados).toBe(0);
    expect(db.doc!.version).toBe(9);
  });
  it("no vuelve a bajar el documento si la versión no ha cambiado", async () => {
    const db = dbFalsa({ data: crearSeed(), version: 3 });
    let lecturas = 0;
    const leerOriginal = db.leerEstado;
    db.leerEstado = async () => (lecturas++, leerOriginal());
    await leer(ahora, db);
    await leer(ahora, db);
    expect(lecturas).toBe(1);
    db.doc = { data: db.doc!.data, version: 4 }; // otro dispositivo guardó
    await leer(ahora, db);
    expect(lecturas).toBe(2);
    await mutar(ahora, (d) => ({ data: { ...d, semanaBase: d.semanaBase } }), db); // guarda y deja la caché al día
    await leer(ahora, db);
    expect(lecturas).toBe(2);
  });
  it("no guarda si el documento es válido", async () => {
    const db = dbFalsa({ data: crearSeed(), version: 3 });
    expect((await leer(ahora, db)).version).toBe(3);
    expect(db.guardados).toBe(0);
  });
});

describe("mutar", () => {
  const anade = (d: ReturnType<typeof crearSeed>) => ({ data: { ...d, avisos: [...d.avisos] , mensajes: [...d.mensajes, { id: "m", conversacionId: "c", autorFamiliaId: "f", texto: "hola", fecha: "x" }] }, extra: 42 });

  it("guarda con la versión leída y devuelve el resultado de fn", async () => {
    const db = dbFalsa({ data: crearSeed(), version: 5 });
    const r = await mutar(ahora, anade, db);
    expect(r.version).toBe(6);
    expect(r.extra).toBe(42);
    expect(db.doc?.data.mensajes.some((m) => m.id === "m")).toBe(true);
  });
  it("reintenta con el estado nuevo si hay conflicto", async () => {
    const db = dbFalsa({ data: crearSeed(), version: 1 });
    let n = 0;
    db.antesDeGuardar = () => {
      // Otro dispositivo guarda antes, solo la primera vez.
      if (n++ === 0) db.doc = { data: { ...db.doc!.data, semanaBase: db.doc!.data.semanaBase }, version: db.doc!.version + 1 };
    };
    let llamadas = 0;
    const r = await mutar(ahora, (d) => (llamadas++, anade(d)), db);
    expect(llamadas).toBe(2);
    expect(r.version).toBe(3);
  });
  it("se rinde tras 5 conflictos seguidos", async () => {
    const db = dbFalsa({ data: crearSeed(), version: 1 });
    db.antesDeGuardar = () => (db.doc = { ...db.doc!, version: db.doc!.version + 1 });
    await expect(mutar(ahora, anade, db)).rejects.toBeInstanceOf(ErrorConflicto);
  });
  it("no guarda si fn devuelve el mismo objeto", async () => {
    const db = dbFalsa({ data: crearSeed(), version: 4 });
    const r = await mutar(ahora, (d) => ({ data: d, error: "no procede" }), db);
    expect(db.guardados).toBe(0);
    expect(r.version).toBe(4);
    expect(r.error).toBe("no procede");
  });
});

describe("simulaciones abandonadas", () => {
  const turnoSim = (id: string, fecha: string) => ({ id, grupoId: "grupo-1", fecha, tramo: "ida" as const, conductorFamiliaId: "fam-1-1", estado: "pendiente" as const, simulado: true as const });
  it("quita las simuladas de días anteriores con sus avisos y deja las de hoy y las reales", async () => {
    const hoy = fechaLocal(ahora);
    const seed = crearSeed();
    const aviso = (turnoId: string) => ({ id: `a-${turnoId}`, grupoId: "grupo-1", turnoId, tipo: "recogido" as const, fecha: "x", texto: "t" });
    const data = { ...seed, turnos: [...seed.turnos, turnoSim("sim-vieja", sumarDias(hoy, -1)), turnoSim("sim-hoy", hoy)], avisos: [...seed.avisos, aviso("sim-vieja"), aviso("sim-hoy")] };
    const r = sinSimulacionesViejas(data, ahora);
    expect(r.turnos.some((t) => t.id === "sim-vieja")).toBe(false);
    expect(r.avisos.some((a) => a.turnoId === "sim-vieja")).toBe(false);
    expect(r.turnos.some((t) => t.id === "sim-hoy")).toBe(true);
    expect(r.turnos.length).toBe(seed.turnos.length + 1);
    expect(sinSimulacionesViejas(seed, ahora)).toBe(seed); // sin cambios: mismo objeto
    // y al leer del servidor
    const db = dbFalsa({ data, version: 1 });
    const leido = await leer(ahora, db);
    expect(leido.data.turnos.some((t) => t.id === "sim-vieja")).toBe(false);
  });
});
