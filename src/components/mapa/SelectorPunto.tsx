"use client";

import type { LatLng } from "@/lib/types";
import Mapa from "./Mapa";

interface Props {
  centro: LatLng;
  valor: LatLng | null;
  onChange: (p: LatLng) => void;
  describedBy?: string;
}

/** Toca el mapa para colocar o mover el marcador. Centrado en `centro` (p. ej. el municipio). */
export default function SelectorPunto({ centro, valor, onChange, describedBy }: Props) {
  return (
    <div>
      <Mapa centro={centro} punto={valor} onElegir={onChange} />
      {/* Alternativa por teclado: el mapa no se puede tocar sin ratón o pantalla táctil. */}
      <button
        type="button"
        id="selector-punto-centro"
        onClick={() => onChange(centro)}
        aria-describedby={describedBy}
        className="boton-secundario mt-3 w-full"
      >
        Usar el centro del mapa
      </button>
    </div>
  );
}
