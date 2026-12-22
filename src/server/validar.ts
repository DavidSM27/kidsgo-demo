// Validación de entradas en la frontera: tipos, longitudes, enums y números finitos.
import { HORA } from "@/lib/acciones";
import { diaDeFecha, fechaLocal, leerFecha } from "@/lib/fechas";
import { DIAS_LABORABLES, type Dia, type LatLng } from "@/lib/types";
import { SEMANAS_MARGEN } from "./limites";

/** Error con código HTTP; el mensaje se muestra tal cual al cliente. */
export class ErrorHttp extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 409 | 413 | 500,
    mensaje: string,
    /** Código estable para que el cliente decida sin leer el texto. */
    readonly codigo?: string,
  ) {
    super(mensaje);
  }
}
const mal = (m: string): never => {
  throw new ErrorHttp(400, m);
};

export const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const objeto = (x: unknown, campo = "El cuerpo"): Record<string, unknown> =>
  x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : mal(`${campo} no es válido.`);

const PROHIBIDOS = /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/;

/** Texto sin caracteres de control ni de dirección (bidi); `saltos` permite el salto de línea (mensajes de chat). */
export function texto(x: unknown, campo: string, max: number, min = 0, saltos = false): string {
  if (typeof x !== "string") return mal(`${campo} debe ser texto.`);
  if (PROHIBIDOS.test(saltos ? x.replace(/\n/g, "") : x)) return mal(`${campo} tiene caracteres no permitidos.`);
  if (x.length > max) return mal(`${campo} es demasiado largo.`);
  if (x.trim().length < min) return mal(min > 1 ? `${campo} es demasiado corto.` : `${campo} es obligatorio.`);
  return x;
}
/** Identificador: texto corto sin espacios ni caracteres de control. */
export const id = (x: unknown, campo: string): string => {
  const s = texto(x, campo, 120, 1);
  return /^[^\s\x00-\x1f]+$/.test(s) ? s : mal(`${campo} no es válido.`);
};
export const booleano = (x: unknown, campo: string): boolean => (typeof x === "boolean" ? x : mal(`${campo} debe ser verdadero o falso.`));
export const numero = (x: unknown, campo: string): number => (typeof x === "number" && Number.isFinite(x) ? x : mal(`${campo} debe ser un número.`));
export const entero = (x: unknown, campo: string, min: number, max: number): number => {
  const n = numero(x, campo);
  return Number.isInteger(n) && n >= min && n <= max ? n : mal(`${campo} no es válido.`);
};
export const unoDe = <T extends string>(x: unknown, campo: string, opciones: readonly T[]): T => (opciones.includes(x as T) ? (x as T) : mal(`${campo} no es válido.`));
export const hora = (x: unknown, campo: string): string => (typeof x === "string" && HORA.test(x) ? x : mal(`${campo} no es una hora válida.`));
export const fecha = (x: unknown, campo: string): string => (typeof x === "string" && FECHA.test(x) ? x : mal(`${campo} no es una fecha válida.`));

export function ubicacion(x: unknown, campo = "La ubicación"): LatLng {
  const o = objeto(x, campo);
  const lat = numero(o.lat, campo);
  const lng = numero(o.lng, campo);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : mal(`${campo} está fuera de rango.`);
}

export function dias(x: unknown, campo: string): Dia[] {
  if (!Array.isArray(x) || x.length > 5) return mal(`${campo} no es válido.`);
  return x.map((d) => unoDe(d, campo, DIAS_LABORABLES));
}

/** Fecha YYYY-MM-DD real y a no más de SEMANAS_MARGEN semanas de hoy. */
export function fechaCercana(x: unknown, campo: string, ahora: Date): string {
  const f = fecha(x, campo);
  if (fechaLocal(leerFecha(f)) !== f) return mal(`${campo} no es una fecha válida.`);
  const dias = Math.round((leerFecha(f).getTime() - leerFecha(fechaLocal(ahora)).getTime()) / 86400000);
  return Math.abs(dias) <= SEMANAS_MARGEN * 7 ? f : mal(`${campo} queda demasiado lejos de hoy.`);
}

/** Un lunes (dentro del margen). */
export function lunesCercano(x: unknown, campo: string, ahora: Date): string {
  const f = fechaCercana(x, campo, ahora);
  return diaDeFecha(f) === "lun" ? f : mal(`${campo} debe ser un lunes.`);
}
