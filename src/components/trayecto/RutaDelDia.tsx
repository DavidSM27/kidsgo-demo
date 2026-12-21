"use client";

import { ExternalLink, Navigation, School } from "lucide-react";
import Gomet from "@/components/Gomet";
import { familiaDeUsuario, usuarioActual } from "@/lib/acceso";
import { MAX_PARADAS_MOVIL, rutaDelTurno } from "@/lib/rutaMaps";
import { useData, useStore } from "@/lib/store";
import type { Turno } from "@/lib/types";

interface Props {
  /** Turno de ida del día elegido; sin él se explica por qué no hay ruta. */
  turno?: Turno;
  /** Solo el botón, sin la lista de paradas. */
  compacto?: boolean;
}

/** Enlace a Google Maps con la ruta de la ida del día y la lista de paradas en orden, terminando en el colegio. */
export default function RutaDelDia({ turno, compacto = false }: Props) {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const yoId = familiaDeUsuario(data, usuarioActual(data, usuarioId))?.id;
  const ruta = rutaDelTurno(data, turno);
  if (compacto && turno?.estado === "completado") return null; // el viaje ya se hizo
  if (!ruta) {
    if (compacto) return null;
    return <p className="rounded-xl bg-marco p-3 text-sm text-tinta-suave">{!turno ? "Ese día no hay viaje de ida, así que no hay ruta que abrir." : turno.tramo === "vuelta" ? "La ruta en Google Maps es solo para la ida al colegio." : "Este viaje todavía no tiene paradas con familias."}</p>;
  }
  const conduzco = turno!.conductorFamiliaId === yoId;
  const colegio = data.colegios.find((c) => c.id === data.grupos.find((g) => g.id === turno!.grupoId)?.colegioId);
  return (
    <div>
      <a href={ruta.url} target="_blank" rel="noopener noreferrer" className={conduzco && !compacto ? "boton w-full" : "boton-secundario w-full"}>
        <Navigation size={20} aria-hidden /> Ver ruta en Google Maps <ExternalLink size={16} aria-hidden />
        <span className="sr-only"> (se abre en otra pestaña)</span>
      </a>
      {ruta.masDeLasDelMovil && <p className="mt-2 rounded-xl bg-aviso-suave p-3 text-sm font-medium text-aviso-texto">En el móvil, Google Maps solo muestra {MAX_PARADAS_MOVIL} paradas intermedias.{compacto ? "" : " Sigue esta lista en orden."}</p>}
      {!compacto && (
        <>
          <ol className="mt-3 flex flex-col gap-2" aria-label="Paradas de la ruta, en orden">
            {ruta.paradas.map((p) => {
              const f = data.familias.find((x) => x.id === p.familiaId);
              return (
                <li key={p.punto.id} className="flex items-center gap-3">
                  {f ? <Gomet id={f.id} nombre={f.progenitor.nombre} size="sm" /> : null}
                  <span className="font-medium">{f?.progenitor.nombre ?? p.punto.nombre}</span>
                  {f?.id === turno!.conductorFamiliaId && <span className="text-sm text-tinta-suave">salida</span>}
                </li>
              );
            })}
            <li className="flex items-center gap-3">
              <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-tinta text-white"><School size={14} /></span>
              <span className="font-medium">Colegio{colegio ? `: ${colegio.nombre}` : ""}</span>
            </li>
          </ol>
          <p className="mt-2 text-sm text-tinta-suave">Las paradas son aproximadas; confirma la dirección exacta en el chat del grupo.</p>
        </>
      )}
    </div>
  );
}
