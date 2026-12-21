"use client";

import { useEffect, useRef, useState } from "react";
import Gomet from "@/components/Gomet";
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
      className="m-auto w-[calc(100%-2rem)] max-w-[22rem] rounded-2xl border-2 border-linea p-4 shadow-flota backdrop:bg-tinta/50"
    >
      {sel && (
        <div>
          <h2 id="dlg-titulo" className="subtitulo">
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
                      className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left hover:bg-accion-suave ${sel.turno?.conductorFamiliaId === familia.id ? "border-accion bg-accion-suave" : "border-linea"}`}
                    >
                      <Gomet id={familia.id} nombre={familia.progenitor.nombre} size="md" />
                      <span className="min-w-0">
                        <span className="block font-semibold">{nombre}</span>
                        <span className="block text-sm text-tinta-suave">{sel.turno?.conductorFamiliaId === familia.id ? "Conduce ahora" : "Puede conducir"}</span>
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl bg-marco px-3 py-2">
                      <Gomet id={familia.id} nombre={familia.progenitor.nombre} size="md" className="opacity-60" />
                      <span className="min-w-0">
                        <span className="block font-semibold">{nombre}</span>
                        <span className="block text-sm text-tinta-suave">No puede conducir: {p.motivo}</span>
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {error && <p role="alert" className="mt-2 font-medium text-error">{error}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {sel.turno ? (
              <button
                type="button"
                aria-disabled={ocupado || undefined}
                onClick={() => elegir(null)}
                className="boton-peligro px-2"
              >
                Quitar conductor
              </button>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => ref.current?.close()} className="boton-secundario">Cancelar</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
