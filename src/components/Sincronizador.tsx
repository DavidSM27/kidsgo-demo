"use client";

import { useEffect } from "react";
import { iniciarSondeo, useStore } from "@/lib/store";

/** Arranca el sondeo del servidor y avisa (role="status") cuando se pierde la conexión. */
export default function Sincronizador() {
  const sinConexion = useStore((s) => s.sinConexion);
  const servidorCaido = useStore((s) => s.servidorCaido);
  useEffect(() => iniciarSondeo(), []);
  return (
    <div role="status" className={sinConexion ? "shrink-0 bg-gomet-amarillo px-4 py-2 text-center text-sm font-semibold" : "sr-only"}>
      {sinConexion ? (servidorCaido ? "La demo no responde, reintentando…" : "Sin conexión con la demo, reintentando…") : ""}
    </div>
  );
}
