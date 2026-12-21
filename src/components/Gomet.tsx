"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { colorGomet, iniciales } from "@/lib/gomet";

const TAMANO = {
  sm: { caja: "size-7 text-xs", tic: "size-3.5 -right-1 -bottom-1", icono: 10, vacio: 16 },
  md: { caja: "size-10 text-sm", tic: "size-4.5 -right-1 -bottom-1", icono: 12, vacio: 20 },
  lg: { caja: "size-14 text-lg", tic: "size-6 -right-1 -bottom-1", icono: 15, vacio: 24 },
} as const;

export type TamanoGomet = keyof typeof TAMANO;

interface Props {
  /** Identificador de la familia: decide el color. */
  id: string;
  /** Nombre del que salen las iniciales. */
  nombre: string;
  size?: TamanoGomet;
  /** Con un nombre visible al lado el gomet es decorativo. Sin él, se anuncia el nombre. */
  conNombreAlLado?: boolean;
  /** Recogido o hecho: tic verde y el gomet se «pega» (escala 0,6 a 1) cuando cambia a hecho. */
  hecho?: boolean;
  className?: string;
}

/** Círculo plano de color con las iniciales de la familia. */
export default function Gomet({ id, nombre, size = "md", conNombreAlLado = true, hecho = false, className = "" }: Props) {
  const c = colorGomet(id);
  const t = TAMANO[size];
  const [inicial] = useState(hecho); // ya estaba hecho al abrir: no se anima
  return (
    <span
      className={`relative inline-flex shrink-0 ${className}`}
      {...(conNombreAlLado ? { "aria-hidden": true } : { role: "img", "aria-label": nombre })}
    >
      <span
        className={`${t.caja} inline-flex items-center justify-center rounded-full font-bold leading-none select-none ${hecho && !inicial ? "gomet-pegar" : ""}`}
        style={{ background: c.fondo, color: c.texto }}
      >
        {iniciales(nombre)}
      </span>
      {hecho && (
        <span className={`absolute ${t.tic} ${!inicial ? "gomet-pegar" : ""} flex items-center justify-center rounded-full border-2 border-white bg-ok text-white`}>
          <Check size={t.icono} strokeWidth={3.5} aria-hidden />
        </span>
      )}
    </span>
  );
}

/** Hueco sin conductor: círculo discontinuo vacío, con «+» si se puede pulsar para asignar. */
export function GometVacio({ size = "md", mas = false, className = "" }: { size?: TamanoGomet; mas?: boolean; className?: string }) {
  const t = TAMANO[size];
  return (
    <span aria-hidden className={`${t.caja} inline-flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-tinta-suave text-accion-oscuro ${className}`}>
      {mas && <Plus size={t.vacio} strokeWidth={2.5} />}
    </span>
  );
}
