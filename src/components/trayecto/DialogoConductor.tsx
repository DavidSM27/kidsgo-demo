"use client";

import { useEffect, useRef, useState } from "react";
import { nombreCorto, puedeConducir } from "@/lib/acceso";
import type { Miembro } from "@/lib/acceso";
import { useOcupado } from "@/lib/useOcupado";
import { leerFecha, NOMBRE_DIA } from "@/lib/fechas";
import type { DemoData, Dia, Grupo, Tramo, Turno } from "@/lib/types";

export interface Seleccion {
  fecha: string;
  dia: Dia;
  tramo: Tramo;
  turno?: Turno;
}

interface Props {
  sel: Seleccion | null;
  data: DemoData;
  grupo: Grupo;
  miembros: Miembro[];
  yoId?: string;
  /** Devuelve el error si no se puede; si va bien, el diálogo se cierra. */
  onElegir: (familiaId: string | null) => Promise<string | undefined>;
  /** Se llama siempre que se cierra (botón, Esc o tras elegir). */
  onCerrar: () => void;
}

/** Elegir conductor de una franja. Solo quien puede conducir es un botón; el resto se muestra con su motivo. */
export default function DialogoConductor({ sel, data, grupo, miembros, yoId, onElegir, onCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [ocupado, ejecutar] = useOcupado();
  const elegir = (familiaId: string | null) =>
    ejecutar(async () => {
      const e = await onElegir(familiaId);
      if (e) setError(e);
      else ref.current?.close();
    });
  useEffect(() => {
    const d = ref.current;
    if (sel && d && !d.open) d.showModal();
  }, [sel]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="dlg-titulo"
      onClose={() => {
        setError("");
        onCerrar();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[22rem] rounded-2xl p-4 backdrop:bg-black/40"
    >
      {sel && (
        <div>
          <h2 id="dlg-titulo" className="text-lg font-bold">
            ¿Quién conduce? {sel.tramo === "ida" ? "Ida" : "Vuelta"} del {NOMBRE_DIA[sel.dia]} {leerFecha(sel.fecha).getDate()}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {miembros.map(({ familia }) => {
              const p = puedeConducir(data, familia, grupo);
              const nombre = `${nombreCorto(familia)}${familia.id === yoId ? " (tú)" : ""}`;
              return (
                <li key={familia.id}>
                  {p.ok ? (
                    <button
                      type="button"
                      aria-disabled={ocupado || undefined}
                      onClick={() => elegir(familia.id)}
                      className={`min-h-11 w-full rounded-xl border-2 px-3 py-2 text-left ${sel.turno?.conductorFamiliaId === familia.id ? "border-marca bg-marca-suave" : "border-black/20"}`}
                    >
                      <span className="block font-semibold">{nombre}</span>
                      <span className="block text-sm text-tinta-suave">Puede conducir</span>
                    </button>
                  ) : (
                    <div className="rounded-xl bg-black/5 px-3 py-2">
                      <span className="block font-semibold">{nombre}</span>
                      <span className="block text-sm text-tinta-suave">No puede conducir: {p.motivo}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {error && <p role="alert" className="mt-2 font-medium text-red-800">{error}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {sel.turno ? (
              <button
                type="button"
                aria-disabled={ocupado || undefined}
                onClick={() => elegir(null)}
                className="min-h-11 rounded-xl border-2 border-red-700 font-semibold text-red-800 hover:bg-red-50 disabled:opacity-40 aria-disabled:opacity-40"
              >
                Quitar conductor
              </button>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => ref.current?.close()} className="boton-secundario rounded-xl">Cancelar</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
