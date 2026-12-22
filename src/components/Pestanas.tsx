"use client";

import { useRef } from "react";

export interface PestanaDef<T extends string> {
  id: T;
  texto: string;
  /** Número pendiente: se muestra como insignia junto al texto. */
  insignia?: number;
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
      <div role="tablist" aria-label={etiqueta} onKeyDown={teclado} className="mt-4 flex gap-0.5 overflow-x-auto rounded-xl bg-marco p-1">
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
            onClick={(e) => { onCambiar(p.id); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}
            className={`min-h-12 min-w-fit flex-1 whitespace-nowrap rounded-lg px-1 text-sm font-semibold ${activa === p.id ? "bg-white text-accion-oscuro shadow-suave" : "text-tinta-suave hover:text-tinta"}`}
          >
            {p.texto}
            {!!p.insignia && (
              <span className="ml-1 rounded-full bg-gomet-amarillo px-1.5 py-0.5 text-xs font-bold text-tinta">
                {p.insignia}
                <span className="sr-only"> pendientes</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-tab-${activa}`} tabIndex={0} className="mt-4">
        {children}
      </div>
    </>
  );
}
