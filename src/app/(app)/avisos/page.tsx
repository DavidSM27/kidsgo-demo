"use client";

import { useState } from "react";
import CabeceraAtras from "@/components/CabeceraAtras";
import IconoAviso from "@/components/IconoAviso";
import { useData, useStore } from "@/lib/store";
import { fechaLocal, horaLocal, leerFecha, sumarDias } from "@/lib/fechas";
import { avisosPorDia, type AvisoVisible } from "@/lib/viaje";

const DIAS_ATRAS = 7;

/** Avisos de un día agrupados por viaje; dentro de cada viaje, en orden de hora. */
function porViaje(avisos: AvisoVisible[]) {
  const viajes = new Map<string, AvisoVisible[]>();
  for (const a of avisos) viajes.set(a.turnoId, [...(viajes.get(a.turnoId) ?? []), a]); // llegan del más reciente al más antiguo
  return [...viajes.values()].map((v) => v.slice().reverse());
}

export default function Avisos() {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const [hoy] = useState(() => fechaLocal(new Date()));
  const [dia, setDia] = useState(hoy);
  const dias = Array.from({ length: DIAS_ATRAS }, (_, i) => sumarDias(hoy, -i));
  const etiqueta = (f: string, i: number) => (i === 0 ? "Hoy" : i === 1 ? "Ayer" : leerFecha(f).toLocaleDateString("es-ES", { weekday: "short", day: "numeric" }));
  const viajes = porViaje(avisosPorDia(data, usuarioId, dia));

  return (
    <>
      <title>Avisos · KidsGo</title>
      <CabeceraAtras href="/inicio" titulo="Avisos" />

      <div role="group" aria-label="Día" className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
        {dias.map((f, i) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === dia}
            aria-label={`${etiqueta(f, i)}, ${leerFecha(f).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}`}
            onClick={() => setDia(f)}
            className={`min-h-12 shrink-0 rounded-xl border-2 px-4 font-semibold ${f === dia ? "border-accion bg-accion text-white" : "border-linea bg-white text-tinta hover:bg-accion-suave"}`}
          >
            {etiqueta(f, i)}
          </button>
        ))}
      </div>

      <div role="region" aria-live="polite" aria-label="Avisos del día elegido">
        {viajes.length === 0 ? (
          <div className="tarjeta mt-6 text-center p-4"><p className="subtitulo">No hubo avisos este día</p><p className="mt-1 text-tinta-suave">Los avisos salen cuando recogen a los niños o llegan al colegio o a casa.</p></div>
        ) : (
          viajes.map((v) => (
            <section key={v[0].turnoId} aria-labelledby={`viaje-${v[0].turnoId}`} className="mt-4">
              <h2 id={`viaje-${v[0].turnoId}`} className="subtitulo">
                {v[0].grupoNombre} · {v[0].tramo === "ida" ? "Ida" : "Vuelta"}
                {v[0].simulado ? " (simulación)" : ""}
              </h2>
              <ul className="mt-2 flex flex-col gap-2">
                {v.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 tarjeta p-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accion-suave text-accion-oscuro"><IconoAviso tipo={a.tipo} size={18} /></span>
                    <p className="min-w-0 flex-1 font-medium">{a.texto}</p>
                    <time dateTime={a.fecha} className="shrink-0 text-sm font-semibold text-tinta-suave">{horaLocal(new Date(a.fecha))}</time>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
