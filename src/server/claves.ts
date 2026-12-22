// Contraseñas con scrypt y sal aleatoria: formato `scrypt$<sal hex>$<hash hex>`.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const LARGO = 64;

const derivar = (clave: string, sal: Buffer) =>
  new Promise<Buffer>((ok, mal) => scrypt(clave, sal, LARGO, (e, k) => (e ? mal(e) : ok(k))));

export async function hashClave(clave: string): Promise<string> {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString("hex")}$${(await derivar(clave, sal)).toString("hex")}`;
}

export async function comprobarClave(clave: string, guardada: string): Promise<boolean> {
  const [tipo, sal, hash] = guardada.split("$");
  if (tipo !== "scrypt" || !sal || !hash || guardada.split("$").length !== 3) return false;
  const esperado = Buffer.from(hash, "hex");
  if (esperado.length !== LARGO) return false;
  return timingSafeEqual(await derivar(clave, Buffer.from(sal, "hex")), esperado);
}
