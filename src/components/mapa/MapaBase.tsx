"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/lib/types";

// divIcon en vez de las imágenes por defecto: con bundlers las rutas de los iconos de Leaflet se rompen.
export const iconoPunto = (color = "#0f766e") =>
  L.divIcon({
    className: "",
    html: `<span style="display:block;width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 22],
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
      {punto && <Marker position={[punto.lat, punto.lng]} icon={iconoPunto()} />}
      {children}
    </MapContainer>
  );
}
