"use client";

import { useRef } from "react";

export interface PestanaDef<T extends string> {
  id: T;
  texto: string;
}

interface Props<T extends string> {
  etiqueta: string;
  pestanas: PestanaDef<T>[];
  activa: T;
  onCambiar: (id: T) => void;
  /** Prefijo único de los ids (varias pestañas en una misma página). */
  idBase: string;
  children: React.ReactNode;
}

/** Pestañas accesibles (patrón tablist): flechas, Inicio y Fin mueven la selección; el panel va incluido. */
export default function Pestanas<T extends string>({ etiqueta, pestanas, activa, onCambiar, idBase, children }: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const i = pestanas.findIndex((p) => p.id === activa);

  const teclado = (e: React.KeyboardEvent) => {
    const n = pestanas.length;
    const destino = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (destino < 0) return;
    e.preventDefault();
    onCambiar(pestanas[destino].id);
    refs.current[destino]?.focus();
  };

  return (
    <>
      <div role="tablist" aria-label={etiqueta} onKeyDown={teclado} style={{ gridTemplateColumns: `repeat(${pestanas.length}, minmax(0, 1fr))` }} className="mt-4 grid gap-1 rounded-2xl bg-marca-suave p-1">
        {pestanas.map((p, k) => (
          <button
            key={p.id}
            ref={(el) => {
              refs.current[k] = el;
            }}
            type="button"
            role="tab"
            id={`${idBase}-tab-${p.id}`}
            aria-selected={activa === p.id}
            aria-controls={activa === p.id ? `${idBase}-panel` : undefined}
            tabIndex={activa === p.id ? 0 : -1}
            onClick={() => onCambiar(p.id)}
            className={`min-h-11 rounded-xl px-1 text-sm font-semibold ${activa === p.id ? "bg-white text-marca-oscuro shadow-sm" : "text-tinta-suave"}`}
          >
            {p.texto}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-tab-${activa}`} tabIndex={0} className="mt-4">
        {children}
      </div>
    </>
  );
}
