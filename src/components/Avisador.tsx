"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import IconoAviso from "@/components/IconoAviso";
import { esReciente, horaLocal } from "@/lib/fechas";
import { lanzarNotificacion } from "@/lib/notificaciones";
import { useData, useStore } from "@/lib/store";
import { avisosVisibles, type AvisoVisible } from "@/lib/viaje";

const MAX_TOASTS = 3;
const SEGUNDOS = 6;

function Toast({ aviso, onCerrar }: { aviso: AvisoVisible; onCerrar: (id: string) => void }) {
  const [pausado, setPausado] = useState(false);
  useEffect(() => {
    if (pausado) return;
    const t = setTimeout(() => onCerrar(aviso.id), SEGUNDOS * 1000);
    return () => clearTimeout(t);
  }, [pausado, onCerrar, aviso.id]);
  return (
    <li
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className="pointer-events-auto flex items-start gap-3 rounded-2xl bg-tinta p-3 text-white shadow-flota"
    >
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accion-suave text-accion-oscuro">
        <IconoAviso tipo={aviso.tipo} />
      </span>
      <p className="min-w-0 flex-1">
        <span className="block font-semibold">{aviso.texto}</span>
        <span className="block text-sm text-white/80">
          {horaLocal(new Date(aviso.fecha))} · {aviso.grupoNombre}
          {aviso.simulado ? " (simulación)" : ""}
        </span>
      </p>
      <button type="button" onClick={() => onCerrar(aviso.id)} aria-label="Cerrar aviso" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/15">
        <X size={18} aria-hidden />
      </button>
    </li>
  );
}

/** Toasts con los avisos nuevos (también los que llegan desde otro dispositivo por el sondeo). Los que ya existían al abrir no se muestran, ni se repiten en las lecturas completas. */
export default function Avisador({ onCantidad }: { onCantidad?: (n: number) => void }) {
  const cargado = useStore((s) => s.cargado);
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const vistos = useRef<{ usuarioId: string | null; ids: Set<string> } | null>(null);
  const [toasts, setToasts] = useState<AvisoVisible[]>([]);

  useEffect(() => {
    if (!cargado) return;
    const avisos = avisosVisibles(data, usuarioId);
    if (!vistos.current || vistos.current.usuarioId !== usuarioId) {
      vistos.current = { usuarioId, ids: new Set(avisos.map((a) => a.id)) };
      setToasts([]);
      return;
    }
    const { ids } = vistos.current;
    const nuevos = avisos.filter((a) => !ids.has(a.id)).reverse(); // el más antiguo primero
    // Los que son de mis propias acciones como conductor no avisan (el historial sí los muestra).
    // Y solo de lo reciente: al entrar en un grupo existente no deben saltar sus avisos antiguos.
    const paraAvisar = nuevos.filter((a) => (!a.conductor || a.simulado) && esReciente(a.fecha));
    for (const a of nuevos) ids.add(a.id);
    if (!paraAvisar.length) return;
    for (const a of paraAvisar) lanzarNotificacion(usuarioId!, `${a.texto} · ${a.grupoNombre}${a.simulado ? " (simulación)" : ""}`, a.id);
    setToasts((prev) => [...prev, ...paraAvisar].slice(-MAX_TOASTS));
  }, [cargado, data, usuarioId]);

  useEffect(() => onCantidad?.(toasts.length), [toasts.length, onCantidad]);

  const cerrar = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-[4.75rem] z-50 px-3">
      <ul className="flex flex-col gap-2">
        {toasts.map((t) => (
          <Toast key={t.id} aviso={t} onCerrar={cerrar} />
        ))}
      </ul>
    </div>
  );
}
