"use client";

import { BadgeCheck, Car, Star } from "lucide-react";
import BotonEscribir from "@/components/chat/BotonEscribir";
import { estaVerificada } from "@/lib/acceso";
import { resumenValoraciones } from "@/lib/confianza";
import { useStore } from "@/lib/store";
import type { DiaCompatible } from "@/lib/emparejar";
import type { Dia, Familia } from "@/lib/types";

const LETRA: Record<Dia, string> = { lun: "L", mar: "M", mie: "X", jue: "J", vie: "V" };
const NOMBRE: Record<Dia, string> = { lun: "lunes", mar: "martes", mie: "miércoles", jue: "jueves", vie: "viernes" };

export const formatoKm = (km: number) => `${km.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;

function Chip({ d }: { d: DiaCompatible }) {
  const que = d.entrada && d.salida ? "entrada y salida" : d.entrada ? "entrada" : "salida";
  return (
    <li className="rounded-lg bg-marca-suave px-2 py-1 text-xs font-bold text-marca-oscuro" aria-label={`${NOMBRE[d.dia]}: coincide ${que}`}>
      <span aria-hidden>
        {LETRA[d.dia]} <span className="font-medium">{d.entrada && d.salida ? "E S" : d.entrada ? "E" : "S"}</span>
      </span>
    </li>
  );
}

/** Tarjeta de una familia. Nunca muestra nombres ni cursos de los hijos: solo cuántos son. */
export default function FamiliaCard({ familia: f, distanciaKm, dias, children }: { familia: Familia; distanciaKm: number; dias: DiaCompatible[]; children?: React.ReactNode }) {
  const n = f.hijos.length;
  const { media: m, num } = resumenValoraciones(useStore((s) => s.data), f.id);
  const media = m.toFixed(1).replace(".", ",");
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm">
      <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
        {f.progenitor.nombre}
        {estaVerificada(f) && (
          <span className="inline-flex items-center gap-1 rounded-full bg-marca-suave px-2 py-0.5 text-xs font-semibold text-marca-oscuro">
            <BadgeCheck size={14} aria-hidden /> Verificada
          </span>
        )}
      </h3>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-tinta-suave">
        <span className="inline-flex items-center gap-1">
          <Star size={14} className="fill-acento text-acento" aria-hidden />
          {num > 0 ? (
            <>
              <span aria-hidden>{`${media} (${num})`}</span>
              <span className="sr-only">{`Valoración media ${media} de 5, ${num} ${num === 1 ? "opinión" : "opiniones"}`}</span>
            </>
          ) : (
            "Sin valoraciones"
          )}
        </span>
        <span>a {formatoKm(distanciaKm)}</span>
        <span>{f.barrio}</span>
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-tinta-suave">
        <span className="inline-flex items-center gap-1">
          <Car size={14} aria-hidden />
          {f.coche.tiene ? `Coche · ${f.coche.plazasLibres} ${f.coche.plazasLibres === 1 ? "plaza" : "plazas"}` : "Sin coche"}
        </span>
        <span>{n} {n === 1 ? "hijo/a" : "hijos/as"}</span>
      </p>
      {dias.length > 0 ? (
        <div className="mt-2">
          <ul className="flex flex-wrap gap-1.5" aria-label="Días con horario compatible">
            {dias.map((d) => <Chip key={d.dia} d={d} />)}
          </ul>
          <p className="mt-1 text-xs text-tinta-suave">E = entrada, S = salida</p>
        </div>
      ) : (
        <p className="mt-2 text-xs text-tinta-suave">Sin días con horario compatible</p>
      )}
      {children && <div className="mt-3">{children}</div>}
      <BotonEscribir familiaId={f.id} className="boton-secundario mt-2 w-full" />
    </article>
  );
}
