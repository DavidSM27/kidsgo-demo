"use client";

import dynamic from "next/dynamic";

/** MapaRuta cargado solo en el cliente. Props: ver MapaRuta. */
const MapaRutaDinamico = dynamic(() => import("./MapaRuta"), {
  ssr: false,
  loading: () => <div role="status" className="h-72 w-full motion-safe:animate-pulse rounded-2xl bg-accion-suave" aria-label="Cargando mapa" />,
});

export default MapaRutaDinamico;
