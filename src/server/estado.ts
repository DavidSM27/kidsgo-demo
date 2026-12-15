// Documento único de la demo: lectura con seed automático y escritura con control de versión.
import { actualizarEstados } from "@/lib/acciones";
import { alinearSemana, crearSeed, datosDelSeed, SEED_VERSION } from "@/data/seed";
import { fechaLocal } from "@/lib/fechas";
import type { DemoData } from "@/lib/types";
import { dbReal, ErrorConfig, type Db, type Documento } from "./db";

export const MAX_REINTENTOS = 5;

export class ErrorConflicto extends Error {}

/** Última lectura de cada base de datos: solo se vuelve a bajar el documento si su versión ha cambiado. Los datos no se modifican nunca (son inmutables). */
const cache = new WeakMap<Db, Documento>();

/** Lee el documento; si no existe o es de un seed más viejo, guarda uno nuevo. Sin alinear ni actualizar estados. */
async function cargar(db: Db): Promise<Documento> {
  for (let i = 0; i < MAX_REINTENTOS; i++) {
    const guardado = cache.get(db);
    const v = guardado ? await db.versionEstado() : null;
    const doc = guardado && v === guardado.version ? guardado : await db.leerEstado();
    if (doc && doc.data.seedVersion === SEED_VERSION) {
      cache.set(db, doc);
      return doc;
    }
    // Un despliegue viejo no debe pisar datos de una versión más nueva del seed.
    if (doc && doc.data.seedVersion > SEED_VERSION) throw new ErrorConfig("Despliegue antiguo: el documento es de una versión más nueva.");
    const seed = crearSeed();
    const version = await db.guardarEstado(seed, doc?.version ?? 0);
    if (version !== null) {
      const nuevo = { data: seed, version };
      cache.set(db, nuevo);
      return nuevo;
    }
  }
  throw new ErrorConflicto("No se pudo crear el estado inicial.");
}

// Con datos compartidos solo se desplaza lo que viene del seed: lo que crean las personas no se toca.
/** Una simulación abandonada (pestaña cerrada a medias) no debe quedarse para siempre: se quitan las de días anteriores con sus avisos. */
export function sinSimulacionesViejas(data: DemoData, ahora: Date): DemoData {
  const hoy = fechaLocal(ahora);
  const ids = new Set(data.turnos.filter((t) => t.simulado && t.fecha < hoy).map((t) => t.id));
  return ids.size ? { ...data, turnos: data.turnos.filter((t) => !ids.has(t.id)), avisos: data.avisos.filter((a) => !ids.has(a.turnoId)) } : data;
}

const alinear = (data: DemoData, ahora: Date) => actualizarEstados(sinSimulacionesViejas(alinearSemana(data, ahora, datosDelSeed().elementos), ahora), ahora);

/** Estado actual con la semana alineada y los estados al día en memoria (no guarda solo por eso). */
export async function leer(ahora: Date, db: Db = dbReal): Promise<Documento> {
  const doc = await cargar(db);
  return { data: alinear(doc.data, ahora), version: doc.version };
}

const espera = () => new Promise((r) => setTimeout(r, 20 + Math.random() * 100));

/**
 * Lee, alinea y aplica `fn` (pura: devuelve `{data, ...resultado}`; puede ser asíncrona). Guarda con la versión leída;
 * si otro guardó antes, espera un poco, vuelve a leer y a aplicar `fn` (hasta MAX_REINTENTOS). Si `fn` devuelve el mismo `data`, no guarda.
 */
export async function mutar<R extends { data: DemoData }>(ahora: Date, fn: (data: DemoData) => R | Promise<R>, db: Db = dbReal): Promise<R & { version: number }> {
  for (let i = 0; i < MAX_REINTENTOS; i++) {
    if (i > 0) await espera();
    const doc = await cargar(db);
    const base = alinear(doc.data, ahora);
    const r = await fn(base);
    if (r.data === base) return { ...r, version: doc.version };
    const version = await db.guardarEstado(r.data, doc.version);
    if (version !== null) {
      cache.set(db, { data: r.data, version });
      return { ...r, version };
    }
  }
  throw new ErrorConflicto("Otro dispositivo guardó a la vez. Inténtalo de nuevo.");
}
