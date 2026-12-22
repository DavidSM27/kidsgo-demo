// Fechas en hora local como texto YYYY-MM-DD. Los instantes (mensajes, avisos...) van en ISO con zona (toISOString).
import { DIAS_LABORABLES } from "./types";
import type { Dia } from "./types";

export const NOMBRE_DIA: Record<Dia, string> = { lun: "lunes", mar: "martes", mie: "miércoles", jue: "jueves", vie: "viernes" };
export const ABREV_DIA: Record<Dia, string> = { lun: "lun", mar: "mar", mie: "mié", jue: "jue", vie: "vie" };
export const LETRA_DIA: Record<Dia, string> = { lun: "L", mar: "M", mie: "X", jue: "J", vie: "V" };

export function fechaLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Fecha local a medianoche a partir de YYYY-MM-DD. */
export function leerFecha(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Lunes de la semana "actual": en sábado y domingo, el lunes que viene. */
export function lunesDeSemana(d: Date): Date {
  const dow = d.getDay();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow));
}

export function sumarDias(fecha: string, dias: number): string {
  const d = leerFecha(fecha);
  d.setDate(d.getDate() + dias);
  return fechaLocal(d);
}

/** Día laborable de una fecha, o null si es fin de semana o no es una fecha válida. */
export function diaDeFecha(fecha: string): Dia | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const d = leerFecha(fecha);
  if (fechaLocal(d) !== fecha) return null;
  return DIAS_LABORABLES[d.getDay() - 1] ?? null;
}

/** "14–18 dic" (o "28 dic – 1 ene" si cruza de mes). */
export function rangoSemana(lunes: string): string {
  const a = leerFecha(lunes);
  const b = leerFecha(sumarDias(lunes, 4));
  const mes = (d: Date) => d.toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${mes(b)}` : `${a.getDate()} ${mes(a)} – ${b.getDate()} ${mes(b)}`;
}

/** "del 22 al 26 de diciembre" (o "del 29 de diciembre al 2 de enero" si cruza de mes). */
export function rangoSemanaLargo(lunes: string): string {
  const a = leerFecha(lunes);
  const b = leerFecha(sumarDias(lunes, 4));
  const mes = (d: Date) => d.toLocaleDateString("es-ES", { month: "long" });
  return a.getMonth() === b.getMonth() ? `del ${a.getDate()} al ${b.getDate()} de ${mes(b)}` : `del ${a.getDate()} de ${mes(a)} al ${b.getDate()} de ${mes(b)}`;
}

export const horaLocal = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Una franja (fecha + hora HH:MM) ya ha empezado: día anterior, o hoy a una hora que ya pasó. */
export function franjaPasada(fecha: string, hora: string, ahora: Date): boolean {
  const hoy = fechaLocal(ahora);
  return fecha < hoy || (fecha === hoy && hora <= horaLocal(ahora));
}

/** ¿Pasaron menos de `ms` (10 min por defecto) desde `iso`? Para avisar solo de lo reciente. */
export const esReciente = (iso: string, ahora = Date.now(), ms = 10 * 60_000) => ahora - Date.parse(iso) < ms;
