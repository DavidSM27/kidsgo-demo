"use client";

import { BadgeCheck, Car, Star } from "lucide-react";
import Gomet from "@/components/Gomet";
import BotonEscribir from "@/components/chat/BotonEscribir";
import { estaVerificada, puedeConducir } from "@/lib/acceso";
import { comentariosRecientes } from "@/lib/confianza";
import { useStore } from "@/lib/store";
import type { Miembro } from "@/lib/acceso";
import type { DemoData, Grupo } from "@/lib/types";

/** Miembros del grupo: único sitio donde se muestran los hijos (nombre y curso) de otras familias. */
export default function FamiliasGrupo({ data, grupo, miembros, yoId }: { data: DemoData; grupo: Grupo; miembros: Miembro[]; yoId?: string }) {
  const usuarioId = useStore((s) => s.usuarioId);
  return (
    <ul className="flex flex-col gap-3">
      {miembros.map(({ familia: f, hijos }) => {
        const p = puedeConducir(data, f, grupo);
        const comentarios = comentariosRecientes(data, usuarioId, f.id, 2);
        return (
          <li key={f.id} className="tarjeta p-4">
            <div className="flex items-center gap-3">
            <Gomet id={f.id} nombre={f.progenitor.nombre} size="md" />
            <h2 className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
              {f.progenitor.nombre}
              {f.id === yoId && <span className="rounded-full bg-accion-suave px-2 py-0.5 text-xs font-bold text-accion-oscuro">Tú</span>}
              {estaVerificada(f) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-ok-suave px-2 py-0.5 text-xs font-semibold text-ok">
                  <BadgeCheck size={14} aria-hidden /> Verificada
                </span>
              )}
            </h2>
            </div>
            <p className="mt-1 flex items-center gap-1 text-sm text-tinta-suave">
              <Car size={14} aria-hidden />
              {f.coche.tiene ? `Coche · ${f.coche.plazasLibres} ${f.coche.plazasLibres === 1 ? "plaza" : "plazas"}` : "Sin coche"}
            </p>
            <p className={`mt-1 text-sm font-medium ${p.ok ? "text-ok" : "text-tinta-suave"}`}>{p.ok ? "Puede conducir" : p.motivo}</p>
            <p className="mt-2 text-sm font-semibold">{hijos.length === 1 ? "Hijo/a" : "Hijos"}</p>
            <ul className="text-sm text-tinta-suave">
              {hijos.map((h, i) => (
                <li key={i}>{h.nombre} · {h.curso}</li>
              ))}
            </ul>
            {f.id !== yoId && <BotonEscribir familiaId={f.id} className="boton-secundario mt-3 w-full" />}
            {comentarios.length > 0 && (
              <>
                <p className="mt-2 text-sm font-semibold">Comentarios recientes</p>
                <ul className="flex flex-col gap-1.5 text-sm">
                  {comentarios.map((c, i) => (
                    <li key={i} className="rounded-xl bg-marco px-3 py-2">
                      <span className="flex items-center gap-0.5" role="img" aria-label={`${c.estrellas} de 5 estrellas`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} size={14} aria-hidden className={n <= c.estrellas ? "fill-gomet-amarillo text-aviso-texto" : "text-tinta-suave"} />
                        ))}
                      </span>
                      <span className="block">{c.comentario}</span>
                      <span className="block text-tinta-suave">{c.autor}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
