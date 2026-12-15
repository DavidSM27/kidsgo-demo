"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Star } from "lucide-react";
import { leerFecha, NOMBRE_DIA, diaDeFecha } from "@/lib/fechas";
import { MAX_COMENTARIO } from "@/lib/confianza";
import { useOcupado } from "@/lib/useOcupado";
import type { Tramo } from "@/lib/types";

export interface ViajeAValorar {
  turnoId: string;
  conductor: string;
  fecha: string;
  tramo: Tramo;
}

/** "ida del lunes 14" */
export function etiquetaViaje(fecha: string, tramo: Tramo): string {
  const dia = diaDeFecha(fecha);
  return `${tramo} del ${dia ? NOMBRE_DIA[dia] + " " : ""}${leerFecha(fecha).getDate()}`;
}

interface Props {
  viaje: ViajeAValorar | null;
  /** Devuelve el error si no se puede; si va bien, el diálogo muestra la confirmación. */
  onEnviar: (turnoId: string, estrellas: number, comentario: string) => Promise<string | undefined>;
  /** Se llama siempre que se cierra. Si el botón que lo abrió sigue en pantalla, el foco ya está en él; si no, el padre debe llevar el foco a un respaldo. */
  onCerrar: (abridorSigueEnDom: boolean) => void;
}

function Formulario({ viaje, onEnviar, cerrar }: { viaje: ViajeAValorar; onEnviar: Props["onEnviar"]; cerrar: () => void }) {
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [ocupado, ejecutar] = useOcupado();
  const id = useId();
  const botonCerrar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (enviado) botonCerrar.current?.focus(); // el botón Enviar ya no existe
  }, [enviado]);

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!estrellas) return setError("Elige de 1 a 5 estrellas.");
    void ejecutar(async () => {
      const r = await onEnviar(viaje.turnoId, estrellas, comentario);
      if (r) setError(r);
      else setEnviado(true);
    });
  };

  return (
    <div>
      <h2 className="text-lg font-bold">Valorar el viaje</h2>
      <p className="text-sm text-tinta-suave first-letter:uppercase">{etiquetaViaje(viaje.fecha, viaje.tramo)}</p>
      <p role="status" className="mt-2 font-medium text-marca-oscuro">{enviado ? "¡Gracias! Tu valoración se ha enviado." : ""}</p>
      {enviado ? (
        <button ref={botonCerrar} type="button" onClick={cerrar} className="boton mt-3 w-full">Cerrar</button>
      ) : (
        <form onSubmit={enviar} noValidate>
          <fieldset className="mt-2">
            <legend className="font-semibold">¿Qué tal el viaje con {viaje.conductor}?</legend>
            <div className="mt-2 flex justify-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="relative flex h-12 w-12 cursor-pointer items-center justify-center">
                  <input type="radio" name={`${id}-estrellas`} value={n} checked={estrellas === n} onChange={() => (setEstrellas(n), setError(""))} className="peer sr-only" />
                  <Star size={36} aria-hidden className={`rounded peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marca ${n <= estrellas ? "fill-acento text-amber-700" : "text-tinta-suave"}`} />
                  <span className="sr-only">{n} {n === 1 ? "estrella" : "estrellas"}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={`${id}-comentario`} className="mt-3 block font-semibold">Comentario (opcional)</label>
          <textarea
            id={`${id}-comentario`}
            value={comentario}
            maxLength={MAX_COMENTARIO}
            rows={3}
            onChange={(e) => setComentario(e.target.value)}
            aria-describedby={`${id}-cuenta`}
            className="mt-1 w-full rounded-xl border-2 border-black/20 p-2"
          />
          <p id={`${id}-cuenta`} className="text-right text-sm text-tinta-suave">{comentario.length}/{MAX_COMENTARIO}</p>
          {error && <p role="alert" className="font-medium text-red-800">{error}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="submit" aria-disabled={ocupado || undefined} className="boton">Enviar</button>
            <button type="button" onClick={cerrar} className="boton-secundario">Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Diálogo para valorar al conductor de un viaje (1–5 estrellas y comentario corto). */
export default function DialogoValorar({ viaje, onEnviar, onCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const abridor = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (viaje && d && !d.open) {
      abridor.current = document.activeElement as HTMLElement | null;
      d.showModal();
    }
  }, [viaje]);

  return (
    <dialog
      ref={ref}
      aria-label="Valorar viaje"
      onClose={() => {
        const sigue = !!abridor.current?.isConnected;
        if (sigue) abridor.current!.focus();
        onCerrar(sigue);
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[22rem] rounded-2xl p-4 backdrop:bg-black/40"
    >
      {viaje && <Formulario key={viaje.turnoId} viaje={viaje} onEnviar={onEnviar} cerrar={() => ref.current?.close()} />}
    </dialog>
  );
}
