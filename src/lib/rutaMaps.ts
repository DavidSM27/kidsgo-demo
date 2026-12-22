// Enlace de Google Maps con la ruta de la ida: de la casa del conductor, recogiendo a cada familia, hasta el colegio.
import { paradasDelTurno, type Parada } from "./viaje";
import type { DemoData, LatLng, Turno } from "./types";

/** Google Maps admite 9 paradas intermedias; en el móvil solo muestra 3. */
export const MAX_PARADAS_MAPS = 9;
export const MAX_PARADAS_MOVIL = 3;

export interface RutaMaps {
  url: string;
  /** Paradas con familia, en orden de ruta: la del conductor (si la tiene) primero. Sin colegio. */
  paradas: Parada[];
  /** Hay más paradas intermedias de las que Maps muestra en el móvil. */
  masDeLasDelMovil: boolean;
}

const coord = (p: LatLng) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

/** Función pura: `paradas` en orden de ruta (solo cuentan las que llevan familia), el conductor y el colegio. */
export function enlaceRutaGoogleMaps(paradas: Parada[], conductorFamiliaId: string | undefined, colegio: LatLng): RutaMaps {
  const conFamilia = paradas.filter((p) => p.familiaId);
  const propia = conFamilia.find((p) => p.familiaId === conductorFamiliaId);
  const intermedias = conFamilia.filter((p) => p !== propia).slice(0, MAX_PARADAS_MAPS);
  const q = new URLSearchParams({ api: "1" });
  if (propia) q.set("origin", coord(propia.punto.ubicacion));
  q.set("destination", coord(colegio));
  if (intermedias.length) q.set("waypoints", intermedias.map((p) => coord(p.punto.ubicacion)).join("|"));
  q.set("travelmode", "driving");
  return { url: `https://www.google.com/maps/dir/?${q}`, paradas: propia ? [propia, ...intermedias] : intermedias, masDeLasDelMovil: intermedias.length > MAX_PARADAS_MOVIL };
}

/** Ruta de un turno de ida con sus paradas reales, o null (vuelta, sin paradas o sin colegio). */
export function rutaDelTurno(data: DemoData, turno: Turno | undefined): RutaMaps | null {
  if (!turno || turno.tramo !== "ida") return null;
  const grupo = data.grupos.find((g) => g.id === turno.grupoId);
  const colegio = data.colegios.find((c) => c.id === grupo?.colegioId);
  const paradas = paradasDelTurno(data, turno);
  return colegio && paradas.some((p) => p.familiaId) ? enlaceRutaGoogleMaps(paradas, turno.conductorFamiliaId, colegio.ubicacion) : null;
}
