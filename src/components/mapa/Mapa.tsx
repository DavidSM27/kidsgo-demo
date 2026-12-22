"use client";

import dynamic from "next/dynamic";

/** Mapa de Leaflet cargado solo en el cliente. Props: ver MapaBase. */
const Mapa = dynamic(() => import("./MapaBase"), {
  ssr: false,
  loading: () => <div role="status" className="h-64 w-full motion-safe:animate-pulse rounded-2xl bg-accion-suave" aria-label="Cargando mapa" />,
});

export default Mapa;
