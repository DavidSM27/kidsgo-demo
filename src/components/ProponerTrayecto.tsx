"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { comparteGrupo, familiaDeUsuario, gruposVisibles, solicitudPendienteEntre, usuarioActual } from "@/lib/acceso";
import { useOcupado } from "@/lib/useOcupado";
import type { Familia } from "@/lib/types";
import { nombreGrupo } from "@/lib/grupo";

/** Botón de la tarjeta: solicitud enviada (con cancelar), ya compartes trayecto o proponer. */
export default function ProponerTrayecto({ familia }: { familia: Familia }) {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const enviar = useStore((s) => s.enviarSolicitud);
  const cancelar = useStore((s) => s.cancelarSolicitud);
  const dialogo = useRef<HTMLDialogElement>(null);
  const botonProponer = useRef<HTMLButtonElement>(null);
  const estadoEnviada = useRef<HTMLDivElement>(null);
  const foco = useRef<"enviada" | "proponer" | null>(null); // a dónde llevar el foco tras el próximo cambio
  const [eleccion, setEleccion] = useState("nuevo");
  const [error, setError] = useState("");
  const [ocupado, ejecutar] = useOcupado();

  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  const pendiente = yo ? solicitudPendienteEntre(data, yo.id, familia.id) : undefined;
  const hayEnviada = pendiente?.deFamiliaId === yo?.id;

  // El botón que tenía el foco desaparece al enviar o cancelar: se lleva el foco al elemento que lo sustituye.
  useEffect(() => {
    const destino = foco.current === "enviada" ? estadoEnviada.current : foco.current === "proponer" ? botonProponer.current : null;
    if (destino) {
      destino.focus();
      foco.current = null;
    }
  }, [hayEnviada]);

  if (!yo) return null;
  if (pendiente) {
    if (!hayEnviada) return <p className="text-sm font-semibold text-accion-oscuro">Te ha enviado una solicitud: respóndela arriba.</p>;
    return (
      <div ref={estadoEnviada} role="status" tabIndex={-1} className="flex flex-wrap items-center gap-3 rounded-xl outline-offset-4">
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-ok"><Check size={16} aria-hidden /> Solicitud enviada</span>
        <button
          type="button"
          aria-disabled={ocupado || undefined}
          onClick={() =>
            ejecutar(async () => {
              foco.current = "proponer";
              const r = await cancelar(pendiente.id);
              if (r.error) foco.current = null;
            })
          }
          className="boton-secundario"
        >
          Cancelar<span className="sr-only"> solicitud a {familia.progenitor.nombre}</span>
        </button>
      </div>
    );
  }
  if (comparteGrupo(data, yo.id, familia.id)) {
    return (
      <p className="flex min-h-12 items-center gap-1 text-sm font-semibold text-ok">
        <Check size={16} aria-hidden /> Ya compartes trayecto
      </p>
    );
  }

  const misGrupos = gruposVisibles(data, usuarioId).filter((g) => !g.familiaIds.includes(familia.id));
  const abrir = () => {
    setEleccion("nuevo");
    setError("");
    dialogo.current?.showModal(); // <dialog> modal: atrapa el foco, Escape cierra y el foco vuelve al botón
  };
  const enviarYa = (e: React.FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      foco.current = "enviada"; // antes de la petición: la vista nueva llega con la respuesta
      const r = await enviar(familia.id, eleccion === "nuevo" ? undefined : eleccion);
      if (r.error) {
        foco.current = null;
        setError(r.error);
      } else dialogo.current?.close();
    });
  };
  const titulo = `Proponer trayecto a ${familia.progenitor.nombre}`;

  return (
    <>
      <button ref={botonProponer} type="button" onClick={abrir} className="boton w-full">
        Proponer trayecto<span className="sr-only"> a {familia.progenitor.nombre}</span>
      </button>
      <dialog ref={dialogo} aria-label={titulo} className="m-auto w-[calc(100%-2rem)] max-w-[22rem] rounded-2xl border-2 border-linea p-5 shadow-flota backdrop:bg-tinta/50">
        <form onSubmit={enviarYa}>
          <h2 className="subtitulo">{titulo}</h2>
          <fieldset className="mt-3 flex flex-col gap-2">
            <legend className="text-sm text-tinta-suave">¿Cómo quieres compartir?</legend>
            {[{ id: "nuevo", texto: "Crear un grupo nuevo" }, ...misGrupos.map((g) => ({ id: g.id, texto: `Invitar a ${nombreGrupo(g)}` }))].map((o) => (
              <label key={o.id} className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-linea px-3">
                <input type="radio" name="eleccion" value={o.id} checked={eleccion === o.id} onChange={() => setEleccion(o.id)} className="size-5 accent-accion" />
                {o.texto}
              </label>
            ))}
          </fieldset>
          {error && <p role="alert" className="mt-3 text-sm font-semibold text-error">{error}</p>}
          <div className="mt-4 flex gap-3">
            <button type="button" aria-disabled={ocupado || undefined} onClick={() => !ocupado && dialogo.current?.close()} className="boton-secundario flex-1">
              Cerrar
            </button>
            <button type="submit" aria-disabled={ocupado || undefined} className="boton flex-1">
              Enviar solicitud
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
