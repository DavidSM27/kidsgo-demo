"use client";

import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { Marker, Polyline, useMap } from "react-leaflet";
import MapaBase from "./MapaBase";
import type { LatLng, PuntoRecogida } from "@/lib/types";

// Un icono por número: si cambiara el objeto en cada render, Leaflet recrearía el marcador (el coche re-renderiza el mapa varias veces por segundo).
const cacheIconos = new Map<number, L.DivIcon>();
const numerado = (n: number) => {
  const c = cacheIconos.get(n);
  if (c) return c;
  const icono = L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:#0f766e;color:#fff;font:700 14px system-ui;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)">${n}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
  cacheIconos.set(n, icono);
  return icono;
};
const ICONO_COCHE = L.divIcon({
  className: "",
  html: `<span style="display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:#fbbf24;border:3px solid #1f2937;box-shadow:0 2px 6px rgba(0,0,0,.6)"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1f2937" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg></span>`,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});
const ICONO_COLEGIO = L.divIcon({
  className: "",
  html: `<span style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:6px;background:#b45309;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M10 21v-6h4v6"/></svg></span>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

/** Encuadra la ruta al abrir (no al editarla, para que el mapa no salte) y publica el centro actual. */
function Vista({ inicial, centroRef }: { inicial: LatLng[]; centroRef?: React.RefObject<(() => LatLng) | null> }) {
  const map = useMap();
  const primera = useRef(inicial);
  useEffect(() => {
    map.fitBounds(L.latLngBounds(primera.current.map((p) => [p.lat, p.lng] as [number, number])), { padding: [30, 30], maxZoom: 16, animate: false });
    if (!centroRef) return;
    centroRef.current = () => {
      const c = map.getCenter();
      return { lat: c.lat, lng: c.lng };
    };
    return () => {
      centroRef.current = null;
    };
  }, [map, centroRef]);
  return null;
}

interface Props {
  puntos: PuntoRecogida[];
  colegio: LatLng;
  colegioNombre: string;
  /** Si es true, tocar el mapa llama a onAnadir. */
  anadiendo?: boolean;
  onAnadir?: (p: LatLng) => void;
  /** Si se da, los puntos se pueden arrastrar; si no, el mapa es de solo lectura. */
  onMover?: (puntoId: string, p: LatLng) => void;
  /** Se rellena con una función que devuelve el centro visible del mapa. */
  centroRef?: React.RefObject<(() => LatLng) | null>;
  /** Posición del coche en el modo presentación. */
  coche?: LatLng;
}

/** Puntos numerados en orden de ruta, colegio al final y una línea que los une (no es el recorrido por calles). */
export default function MapaRuta({ puntos, colegio, colegioNombre, anadiendo = false, onAnadir, onMover, centroRef, coche }: Props) {
  const linea = useMemo(() => [...puntos.map((p) => p.ubicacion), colegio].map((p) => [p.lat, p.lng] as [number, number]), [puntos, colegio]);
  return (
    <MapaBase centro={colegio} className="h-72 w-full" onElegir={anadiendo ? onAnadir : undefined}>
      <Vista inicial={[...puntos.map((p) => p.ubicacion), colegio]} centroRef={centroRef} />
      <Polyline positions={linea} pathOptions={{ color: "#0f766e", weight: 4, dashArray: "8 8" }} />
      <Marker position={[colegio.lat, colegio.lng]} icon={ICONO_COLEGIO} title={colegioNombre} keyboard={false} />
      {puntos.map((p, i) => (
        <Marker
          key={p.id}
          position={[p.ubicacion.lat, p.ubicacion.lng]}
          icon={numerado(i + 1)}
          title={`${i + 1}. ${p.nombre}`}
          draggable={!!onMover}
          eventHandlers={{
            dragend: (e) => {
              const c = (e.target as L.Marker).getLatLng();
              onMover?.(p.id, { lat: c.lat, lng: c.lng });
            },
          }}
        />
      ))}
      {coche && <Marker position={[coche.lat, coche.lng]} icon={ICONO_COCHE} title="Coche" interactive={false} keyboard={false} zIndexOffset={1000} />}
    </MapaBase>
  );
}
