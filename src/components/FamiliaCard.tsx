"use client";

import { BadgeCheck, Car, Star } from "lucide-react";
import Gomet from "@/components/Gomet";
import BotonEscribir from "@/components/chat/BotonEscribir";
import { estaVerificada } from "@/lib/acceso";
import { resumenValoraciones } from "@/lib/confianza";
import { useData } from "@/lib/store";
import type { DiaCompatible } from "@/lib/emparejar";
import type { Dia, Familia } from "@/lib/types";


export const formatoKm = (km: number) => `${km.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;

const ABREV: Record<Dia, string> = { lun: "Lun", mar: "Mar", mie: "Mié", jue: "Jue", vie: "Vie" };

/** Días compatibles en texto llano, agrupados: "Lun, Mié · ida y vuelta". */
function textoDias(dias: DiaCompatible[]): string[] {
  const grupo = (f: (d: DiaCompatible) => boolean) => dias.filter(f).map((d) => ABREV[d.dia]).join(", ");
  return [
    [grupo((d) => d.entrada && d.salida), "ida y vuelta"],
    [grupo((d) => d.entrada && !d.salida), "solo ida"],
    [grupo((d) => !d.entrada && d.salida), "solo vuelta"],
  ].flatMap(([d, q]) => (d ? [`${d} · ${q}`] : []));
}

/** Tarjeta de una familia. Nunca muestra nombres ni cursos de los hijos: solo cuántos son. */
export default function FamiliaCard({ familia: f, distanciaKm, dias, children }: { familia: Familia; distanciaKm: number; dias: DiaCompatible[]; children?: React.ReactNode }) {
  const n = f.hijos.length;
  const { media: m, num } = resumenValoraciones(useData(), f.id);
  const media = m.toFixed(1).replace(".", ",");
  return (
    <article className="tarjeta p-4">
      <div className="flex items-center gap-3">
        <Gomet id={f.id} nombre={f.progenitor.nombre} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-tight">{f.progenitor.nombre}</h3>
          <p className="text-sm text-tinta-suave">{f.barrio} · a {formatoKm(distanciaKm)}</p>
        </div>
        {estaVerificada(f) && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ok-suave px-2 py-1 text-xs font-semibold text-ok">
            <BadgeCheck size={14} aria-hidden /> Verificada
          </span>
        )}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm text-tinta-suave">
        <span className="inline-flex items-center gap-1">
          <Star size={14} className="fill-gomet-amarillo text-aviso-texto" aria-hidden />
          {num > 0 ? (
            <>
              <span aria-hidden>{`${media} (${num})`}</span>
              <span className="sr-only">{`Valoración media ${media} de 5, ${num} ${num === 1 ? "opinión" : "opiniones"}`}</span>
            </>
          ) : (
            "Sin valoraciones"
          )}
        </span>
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-tinta-suave">
        <span className="inline-flex items-center gap-1">
          <Car size={14} aria-hidden />
          {f.coche.tiene ? `Coche · ${f.coche.plazasLibres} ${f.coche.plazasLibres === 1 ? "plaza" : "plazas"}` : "Sin coche"}
        </span>
        <span>{n} {n === 1 ? "hijo/a" : "hijos/as"}</span>
      </p>
      {dias.length > 0 ? (
        <div className="mt-2 text-sm">
          <p className="font-semibold">Días con horario compatible</p>
          <ul>{textoDias(dias).map((t) => <li key={t} className="text-tinta-suave">{t}</li>)}</ul>
        </div>
      ) : (
        <p className="mt-2 text-sm text-tinta-suave">Sin días con horario compatible</p>
      )}
      {children && <div className="mt-3">{children}</div>}
      <BotonEscribir familiaId={f.id} className="boton-secundario mt-2 w-full" />
    </article>
  );
}
