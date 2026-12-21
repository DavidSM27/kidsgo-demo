"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/lib/types";

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const SOMBRA = "box-shadow:0 2px 6px rgba(29,42,68,.35)";

// divIcon en vez de las imágenes por defecto: con bundlers las rutas de los iconos de Leaflet se rompen.
/** Marcador de gomet: círculo plano de color con las iniciales. `realce` lo agranda y le pone un aro de tinta. */
export const iconoGomet = (fondo: string, texto: string, letras: string, realce = false) => {
  const t = realce ? 40 : 32;
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${t}px;height:${t}px;border-radius:50%;background:${fondo};color:${texto};font:700 ${realce ? 14 : 12}px Rubik,system-ui,sans-serif;border:3px solid ${realce ? "#1d2a44" : "#fff"};${SOMBRA}">${esc(letras)}</span>`,
    iconSize: [t, t],
    iconAnchor: [t / 2, t / 2],
  });
};

/** Marcador de un punto sin familia: círculo discontinuo con su número. */
export const iconoPunto = (n?: number) =>
  L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:#fff;color:#1d2a44;font:700 13px Rubik,system-ui,sans-serif;border:3px dashed #1d2a44;${SOMBRA}">${n ?? ""}</span>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });

const SVG = (cuerpo: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${cuerpo}</svg>`;
/** El colegio: cuadrado redondeado azul, distinto de los gomets. */
export const ICONO_COLEGIO = L.divIcon({
  className: "",
  html: `<span style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9px;background:#1a419a;border:3px solid #fff;${SOMBRA}">${SVG('<path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M10 21v-6h4v6"/>')}</span>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});
/** Mi casa: círculo marino. */
export const ICONO_CASA = L.divIcon({
  className: "",
  html: `<span style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:#1d2a44;border:3px solid #fff;${SOMBRA}">${SVG('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>')}</span>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

function Centrar({ centro }: { centro: LatLng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([centro.lat, centro.lng]);
  }, [map, centro.lat, centro.lng]);
  return null;
}

function Toques({ onElegir }: { onElegir: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onElegir({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

interface Props {
  centro: LatLng;
  zoom?: number;
  punto?: LatLng | null;
  onElegir?: (p: LatLng) => void;
  children?: React.ReactNode;
  className?: string;
}

/** Mapa OSM reutilizable. Úsalo siempre a través de `Mapa` (carga dinámica, sin SSR). */
export default function MapaBase({ centro, zoom = 14, punto, onElegir, children, className = "h-64 w-full" }: Props) {
  return (
    <MapContainer center={[centro.lat, centro.lng]} zoom={zoom} className={`${className} z-0 rounded-2xl`} scrollWheelZoom zoomControl={false}>
      <ZoomControl zoomInTitle="Acercar" zoomOutTitle="Alejar" />
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Centrar centro={centro} />
      {onElegir && <Toques onElegir={onElegir} />}
      {punto && <Marker position={[punto.lat, punto.lng]} icon={ICONO_CASA} />}
      {children}
    </MapContainer>
  );
}
