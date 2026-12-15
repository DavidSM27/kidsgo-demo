import type { LatLng } from "./types";

/** Rejilla de ~200 m: nadie comparte su casa exacta. */
export const aproximarPunto = (p: LatLng): LatLng => ({ lat: Math.round(p.lat * 500) / 500, lng: Math.round(p.lng * 500) / 500 });

/** Distancia en km entre dos puntos (haversine). */
export function distanciaKm(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
