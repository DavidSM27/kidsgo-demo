"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store";

/** Si otra pestaña cambia los datos guardados, esta los vuelve a leer. */
export default function SincronizarPestanas() {
  useEffect(() => {
    const alCambiar = (e: StorageEvent) => {
      if (e.key === "kidsgo-demo") useStore.persist.rehydrate();
    };
    window.addEventListener("storage", alCambiar);
    return () => window.removeEventListener("storage", alCambiar);
  }, []);
  return null;
}
