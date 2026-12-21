"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Gomet, { GometVacio } from "@/components/Gomet";
import AvisoEstado from "@/components/AvisoEstado";
import { useData, useStore } from "@/lib/store";
import { familiaDeUsuario, gruposVisibles, nombreCorto, proximoViaje, usuarioActual } from "@/lib/acceso";
import { ABREV_DIA, LETRA_DIA, diaDeFecha } from "@/lib/fechas";
import { DIAS_LABORABLES } from "@/lib/types";
import type { Grupo } from "@/lib/types";
import { nombreGrupo } from "@/lib/grupo";

function Tarjeta({ g, enlace }: { g: Grupo; enlace: boolean }) {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const [ahora] = useState(() => new Date());
  const v = proximoViaje(data, usuarioId, g.id, ahora);
  const n = g.familiaIds.length;
  const dia = v ? ABREV_DIA[diaDeFecha(v.fecha)!] : "";
  const miembros = g.familiaIds.flatMap((id) => data.familias.find((f) => f.id === id) ?? []);
  const contenido = (
    <>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{nombreGrupo(g)}</p>
        <div className="mt-2 flex items-center">
          <ul aria-hidden className="flex -space-x-2">
            {miembros.slice(0, 5).map((f) => (
              <li key={f.id} className="rounded-full ring-2 ring-white"><Gomet id={f.id} nombre={f.progenitor.nombre} size="sm" /></li>
            ))}
          </ul>
          <span className="ml-3 text-sm text-tinta-suave">{n} {n === 1 ? "familia" : "familias"}</span>
        </div>
        <p className="mt-2 text-sm">
          <span className="sr-only">Días: {DIAS_LABORABLES.filter((d) => g.dias.includes(d)).map((d) => ABREV_DIA[d]).join(", ")}. </span>
          <span aria-hidden className="font-bold tracking-widest">{DIAS_LABORABLES.map((d) => (g.dias.includes(d) ? LETRA_DIA[d] : "·")).join(" ")}</span>
          <span className="text-tinta-suave"> · Ida {g.horaIda} · Vuelta {g.horaVuelta}</span>
        </p>
        {v && (
          <p className="mt-2 flex items-center gap-2 rounded-xl bg-marco px-3 py-2 text-sm">
            {v.conductor ? <Gomet id={v.conductor.id} nombre={v.conductor.progenitor.nombre} size="sm" /> : <GometVacio size="sm" />}
            <span>Próximo: <span className="font-semibold">{dia} {v.hora}</span> · {v.conductor ? `conduce ${nombreCorto(v.conductor)}` : v.inapto ? `${nombreCorto(v.inapto)} ya no puede conducir` : "sin conductor asignado"}</span>
          </p>
        )}
      </div>
      {enlace && <ChevronRight size={22} className="shrink-0 text-tinta-suave" aria-hidden />}
    </>
  );
  const clases = "tarjeta flex items-center gap-2 p-4";
  return enlace ? (
    <Link href={`/trayectos/${g.id}`} className={`${clases} min-h-12 hover:bg-accion-suave`}>
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}

export default function Trayectos() {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const usuario = usuarioActual(data, usuarioId);
  const yo = familiaDeUsuario(data, usuario);
  const grupos = gruposVisibles(data, usuarioId);

  return (
    <>
      <title>Trayectos · KidsGo</title>
      <h1 className="titulo">Trayectos</h1>
      {grupos.length === 0 ? (
        yo && yo.estado !== "validada" ? <AvisoEstado estado={yo.estado} contexto="trayectos" /> : <div className="tarjeta mt-4 p-4">
            <p className="subtitulo">Aún no tienes grupos</p>
            <p className="mt-1">{usuario?.rol === "admin" ? "Cuando las familias formen grupos, los verás aquí." : "Un grupo son varias familias que se turnan para llevar a los niños. Busca familias cerca y propón un trayecto."}</p>
            {usuario?.rol !== "admin" && <Link href="/familias" className="boton mt-3 w-full">Buscar familias cerca</Link>}
          </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {grupos.map((g) => (
            <li key={g.id}>
              <Tarjeta g={g} enlace={usuario?.rol !== "admin"} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
