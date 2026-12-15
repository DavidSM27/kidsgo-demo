// Acceso a Supabase solo por RPC (la tabla no se lee directamente). Solo se importa desde el servidor: usa secretos.
import type { DemoData } from "@/lib/types";

/** Falta configuración del servidor (variable de entorno). El mensaje nombra la variable, nunca su valor. */
export class ErrorConfig extends Error {}
/** Fallo al hablar con la base de datos. */
export class ErrorDb extends Error {}

export interface Documento {
  data: DemoData;
  version: number;
}

/** Lo que necesita `estado.ts`: se puede sustituir por un falso en memoria. */
export interface Db {
  leerEstado(): Promise<Documento | null>;
  versionEstado(): Promise<number | null>;
  /** La nueva versión, o null si otro guardó antes (conflicto). `version` es la leída (0 si no existía). */
  guardarEstado(data: DemoData, version: number): Promise<number | null>;
}

const TIMEOUT_MS = 8000;

function env(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new ErrorConfig(`Falta la variable de entorno ${nombre}.`);
  return v;
}

/** Documento de este entorno: sin `DEMO_DOC` no se envía `p_doc` (la RPC usa el 1, producción); con ella, 1 o 2. */
function documento(): Record<string, number> {
  const v = process.env.DEMO_DOC;
  if (v === undefined || v === "") return {};
  if (v !== "1" && v !== "2") throw new ErrorConfig("DEMO_DOC debe ser 1 o 2.");
  return { p_doc: Number(v) };
}

async function rpc<T>(fn: string, cuerpo: Record<string, unknown>): Promise<T> {
  const url = env("SUPABASE_URL").replace(/\/+$/, "");
  const clave = env("SUPABASE_PUBLISHABLE_KEY");
  const secreto = env("DEMO_DB_SECRET");
  const doc = documento();
  let res: Response;
  try {
    res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: clave, "Content-Type": "application/json" },
      body: JSON.stringify({ p_secreto: secreto, ...doc, ...cuerpo }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ErrorDb("No se pudo conectar con la base de datos.");
  }
  if (!res.ok) {
    let codigo = "";
    try {
      codigo = String(((await res.json()) as { code?: string }).code ?? "");
    } catch {}
    if (doc.p_doc !== undefined && (codigo.startsWith("PGRST") || res.status === 404)) console.error("[db] Aplica supabase/migrations/0002_documento_por_entorno.sql");
    throw new ErrorDb(codigo === "42501" ? "La base de datos rechazó el secreto (no autorizado)." : `La base de datos respondió ${res.status} (${fn}).`);
  }
  return (await res.json()) as T;
}

export const dbReal: Db = {
  async leerEstado() {
    const filas = await rpc<{ data: DemoData; version: number }[]>("leer_estado", {});
    return filas.length ? { data: filas[0].data, version: Number(filas[0].version) } : null;
  },
  async versionEstado() {
    const v = await rpc<number | null>("version_estado", {});
    return v === null ? null : Number(v);
  },
  async guardarEstado(data, version) {
    const v = await rpc<number | null>("guardar_estado", { p_data: data, p_version: version });
    return v === null ? null : Number(v);
  },
};

