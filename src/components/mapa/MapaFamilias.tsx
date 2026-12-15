"use client";

import L from "leaflet";
import { useEffect } from "react";
import { Circle, Marker, useMap } from "react-leaflet";
import MapaBase, { iconoPunto } from "./MapaBase";
import type { Candidata } from "@/lib/emparejar";
import type { LatLng } from "@/lib/types";

const svg = (cuerpo: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${cuerpo}</svg>`;
const insignia = (color: string, radio: string, cuerpo: string) =>
  L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:${radio};background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)">${svg(cuerpo)}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

const ICONO_CASA = insignia("#2563eb", "50%", '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>');
const ICONO_COLEGIO = insignia("#b45309", "6px", '<path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M10 21v-6h4v6"/>');
const ICONO_FAMILIA = iconoPunto("#0f766e");
const ICONO_ELEGIDA = iconoPunto("#dc2626");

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
      <Circle center={[casa.lat, casa.lng]} radius={maxKm * 1000} pathOptions={{ color: "#0f766e", weight: 2, fillOpacity: 0.08 }} />
      <Marker position={[casa.lat, casa.lng]} icon={ICONO_CASA} title="Mi casa" keyboard={false} />
      <Marker position={[colegio.lat, colegio.lng]} icon={ICONO_COLEGIO} title={colegioNombre} keyboard={false} />
      {candidatas.map((c) => (
        <Marker
          key={c.familia.id}
          position={[c.familia.casa.lat, c.familia.casa.lng]}
          icon={c.familia.id === elegida ? ICONO_ELEGIDA : ICONO_FAMILIA}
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
