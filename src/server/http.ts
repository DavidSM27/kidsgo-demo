// Envoltorio común de las rutas: errores a JSON {error} con su código, sin trazas.
import { NextResponse } from "next/server";
import { ErrorConfig, ErrorDb } from "./db";
import { ErrorConflicto } from "./estado";
import { MAX_BODY_BYTES } from "./limites";
import { ErrorHttp } from "./validar";

export async function responder(f: () => Promise<unknown>): Promise<NextResponse> {
  try {
    return NextResponse.json(await f(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const [status, error] =
      e instanceof ErrorHttp ? [e.status, e.message]
      : e instanceof ErrorConflicto ? [409, e.message]
      : [500, "Error del servidor."];
    const codigo = e instanceof ErrorHttp ? e.codigo : undefined;
    // El detalle (sin secretos) solo va al log; al cliente, un mensaje genérico.
    if (status === 500) console.error("[api]", e instanceof ErrorConfig || e instanceof ErrorDb ? e.message : "error inesperado");
    return NextResponse.json(codigo ? { error, codigo } : { error }, { status, headers: { "Cache-Control": "no-store" } });
  }
}

/** Cuerpo JSON de la petición; si no es JSON, null (las funciones de ruta lo rechazan con 400). Más de MAX_BODY_BYTES: 413 (se mira `content-length` antes de leer). */
export async function cuerpoJson(req: Request): Promise<unknown> {
  const largo = Number(req.headers.get("content-length") ?? 0);
  if (largo > MAX_BODY_BYTES) throw new ErrorHttp(413, "El cuerpo es demasiado grande.");
  const t = await req.text();
  if (t.length > MAX_BODY_BYTES) throw new ErrorHttp(413, "El cuerpo es demasiado grande.");
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}
