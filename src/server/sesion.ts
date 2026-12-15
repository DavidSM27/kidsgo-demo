// Token de sesión firmado: base64url(JSON {u, exp}) + "." + HMAC-SHA256. Sin cookies: el cliente lo manda en Authorization: Bearer.
import { createHmac, timingSafeEqual } from "node:crypto";
import { ErrorConfig } from "./db";

export const DURACION_MS = 7 * 24 * 3600_000;

const firmar = (cuerpo: string) => {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto) throw new ErrorConfig("Falta la variable de entorno SESSION_SECRET.");
  return createHmac("sha256", secreto).update(cuerpo).digest("base64url");
};

export function crearToken(usuarioId: string, ahora = Date.now()): string {
  const cuerpo = Buffer.from(JSON.stringify({ u: usuarioId, exp: ahora + DURACION_MS })).toString("base64url");
  return `${cuerpo}.${firmar(cuerpo)}`;
}

/** El id de usuario si el token es auténtico y no ha caducado; si no, null. */
export function verificarToken(token: string | null | undefined, ahora = Date.now()): string | null {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 2 || !partes[0] || !partes[1]) return null;
  const esperada = Buffer.from(firmar(partes[0]));
  const recibida = Buffer.from(partes[1]);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  try {
    const p = JSON.parse(Buffer.from(partes[0], "base64url").toString("utf8")) as { u?: unknown; exp?: unknown };
    return typeof p.u === "string" && typeof p.exp === "number" && p.exp > ahora ? p.u : null;
  } catch {
    return null;
  }
}

/** Token de una cabecera `Authorization: Bearer …`. */
export const tokenDeCabecera = (cabecera: string | null): string | null => (cabecera?.startsWith("Bearer ") ? cabecera.slice(7).trim() || null : null);
