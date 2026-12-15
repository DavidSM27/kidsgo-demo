// La firma y la verificación de los QR corren solo en el servidor (el cliente nunca ve `qrSecret`).
import type { Colegio } from "./types";

export type MotivoQr = "formato" | "colegio_desconocido" | "firma" | "caducado" | "otro_colegio";

export const MENSAJES_QR: Record<MotivoQr, string> = {
  formato: "Esto no parece un código de KidsGo. Prueba con el QR de tu colegio.",
  colegio_desconocido: "No reconocemos este colegio. Prueba con el QR de tu colegio.",
  firma: "Este código no es válido. Pide al colegio uno nuevo.",
  caducado: "Este código ha caducado. Pide al colegio el QR actual.",
  otro_colegio: "Este código es de otro colegio. Escanea el QR de tu colegio.",
};

export type ResultadoQr = { ok: true; colegio: Colegio } | { ok: false; motivo: MotivoQr };

export class SinContextoSeguro extends Error {
  constructor() {
    super("Para usar los códigos QR abre la demo en https o en localhost");
    this.name = "SinContextoSeguro";
  }
}

async function firmar(colegioId: string, version: number, secreto: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new SinContextoSeguro();
  const enc = new TextEncoder();
  const clave = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = new Uint8Array(await crypto.subtle.sign("HMAC", clave, enc.encode(`${colegioId}:${version}`)));
  let bin = "";
  for (const b of firma) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Comparación en tiempo constante (sirve en navegador y en Node, donde `crypto.timingSafeEqual` no existe en el navegador). */
function iguales(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

export async function firmarQr(colegio: Colegio): Promise<string> {
  return `kidsgo:1:${colegio.id}:${colegio.qrVersion}:${await firmar(colegio.id, colegio.qrVersion, colegio.qrSecret)}`;
}

export async function verificarQr(texto: string, colegios: Colegio[], colegioIdEsperado: string): Promise<ResultadoQr> {
  const partes = texto.trim().split(":");
  const version = Number(partes[3]);
  if (partes.length !== 5 || partes[0] !== "kidsgo" || partes[1] !== "1" || !/^\d+$/.test(partes[3]) || !partes[4]) {
    return { ok: false, motivo: "formato" };
  }
  const colegio = colegios.find((c) => c.id === partes[2]);
  if (!colegio) return { ok: false, motivo: "colegio_desconocido" };
  // La firma se comprueba con el secreto del colegio y la versión que trae el código.
  if (!iguales(await firmar(colegio.id, version, colegio.qrSecret), partes[4])) return { ok: false, motivo: "firma" };
  if (version !== colegio.qrVersion) return { ok: false, motivo: "caducado" };
  if (colegio.id !== colegioIdEsperado) return { ok: false, motivo: "otro_colegio" };
  return { ok: true, colegio };
}
