// Gomets: un color plano por familia, estable (mismo id, mismo color). Cada fondo lleva su color de texto con contraste AA.
export const GOMETS = [
  { nombre: "rojo", fondo: "#d6362d", texto: "#ffffff" },
  { nombre: "amarillo", fondo: "#ffc531", texto: "#1d2a44" },
  { nombre: "azul", fondo: "#2f6fdf", texto: "#ffffff" },
  { nombre: "verde", fondo: "#2fa86a", texto: "#1d2a44" },
  { nombre: "naranja", fondo: "#f27a24", texto: "#1d2a44" },
  { nombre: "morado", fondo: "#8a56d6", texto: "#ffffff" },
] as const;

export type ColorGomet = (typeof GOMETS)[number];

/** Color del gomet de una familia (hash FNV-1a estable). */
export function colorGomet(id: string): ColorGomet {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return GOMETS[(h >>> 0) % GOMETS.length];
}

/** Iniciales (hasta dos) de un nombre: "Sergio Ramos" -> "SR". */
export function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[1][0] : "")).toUpperCase();
}
