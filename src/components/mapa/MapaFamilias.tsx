"use client";

import L from "leaflet";
import { useEffect } from "react";
import { Circle, Marker, useMap } from "react-leaflet";
import MapaBase, { ICONO_CASA, ICONO_COLEGIO, iconoGomet } from "./MapaBase";
import { colorGomet, iniciales } from "@/lib/gomet";
import type { Candidata } from "@/lib/emparejar";
import type { LatLng } from "@/lib/types";

const cache = new Map<string, L.DivIcon>();
// Un icono por familia y estado: si el objeto cambiara en cada render, Leaflet recrearía el marcador.
const iconoFamilia = (id: string, nombre: string, realce: boolean) => {
  const k = `${id}|${realce}`;
  let i = cache.get(k);
  if (!i) {
    const c = colorGomet(id);
    i = iconoGomet(c.fondo, c.texto, iniciales(nombre), realce);
    cache.set(k, i);
  }
  return i;
};

/** Encuadra el círculo del radio de búsqueda. */
function Encuadrar({ centro, km }: { centro: LatLng; km: number }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(L.latLng(centro.lat, centro.lng).toBounds(km * 2000), { animate: false });
  }, [map, centro.lat, centro.lng, km]);
  return null;
}

interface Props {
  casa: LatLng;
  colegio: LatLng;
  colegioNombre: string;
  maxKm: number;
  candidatas: Candidata[];
  elegida: string | null;
  onElegir: (familiaId: string) => void;
}

/** Mi casa, el colegio y las candidatas (sin cursos ni datos de los hijos). */
export default function MapaFamilias({ casa, colegio, colegioNombre, maxKm, candidatas, elegida, onElegir }: Props) {
  return (
    <MapaBase centro={casa} className="h-72 w-full">
      <Encuadrar centro={casa} km={maxKm} />
      <Circle center={[casa.lat, casa.lng]} radius={maxKm * 1000} pathOptions={{ color: "#2358c4", weight: 2, fillOpacity: 0.07 }} />
      <Marker position={[casa.lat, casa.lng]} icon={ICONO_CASA} title="Mi casa" keyboard={false} />
      <Marker position={[colegio.lat, colegio.lng]} icon={ICONO_COLEGIO} title={colegioNombre} keyboard={false} />
      {candidatas.map((c) => (
        <Marker
          key={c.familia.id}
          position={[c.familia.casa.lat, c.familia.casa.lng]}
          icon={iconoFamilia(c.familia.id, c.familia.progenitor.nombre, c.familia.id === elegida)}
          zIndexOffset={c.familia.id === elegida ? 500 : 0}
          title={c.familia.progenitor.nombre}
          alt={c.familia.progenitor.nombre}
          eventHandlers={{
            click: () => onElegir(c.familia.id),
            // Enter o Espacio con el marcador enfocado
            keydown: (e) => {
              const k = e.originalEvent.key;
              if (k === "Enter" || k === " ") {
                e.originalEvent.preventDefault();
                onElegir(c.familia.id);
              }
            },
          }}
        />
      ))}
    </MapaBase>
  );
}
