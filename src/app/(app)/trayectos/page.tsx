"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import AvisoEstado from "@/components/AvisoEstado";
import { useStore } from "@/lib/store";
import { familiaDeUsuario, gruposVisibles, nombreCorto, proximoViaje, usuarioActual } from "@/lib/acceso";
import { ABREV_DIA, LETRA_DIA, diaDeFecha } from "@/lib/fechas";
import { DIAS_LABORABLES } from "@/lib/types";
import type { Grupo } from "@/lib/types";

function Tarjeta({ g, enlace }: { g: Grupo; enlace: boolean }) {
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const [ahora] = useState(() => new Date());
  const refrescarEstados = useStore((s) => s.refrescarEstados);
  useEffect(() => {
    refrescarEstados();
  }, [refrescarEstados]);
  const v = proximoViaje(data, usuarioId, g.id, ahora);
  const n = g.familiaIds.length;
  const dia = v ? ABREV_DIA[diaDeFecha(v.fecha)!] : "";
  const contenido = (
    <>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{g.nombre}</p>
        <p className="text-sm text-tinta-suave">{n} {n === 1 ? "familia" : "familias"}</p>
        <p className="mt-1 text-sm">
          <span className="sr-only">Días: {DIAS_LABORABLES.filter((d) => g.dias.includes(d)).map((d) => ABREV_DIA[d]).join(", ")}. </span>
          <span aria-hidden className="font-bold tracking-widest">{DIAS_LABORABLES.map((d) => (g.dias.includes(d) ? LETRA_DIA[d] : "·")).join(" ")}</span>
          <span className="text-tinta-suave"> · Ida {g.horaIda} · Vuelta {g.horaVuelta}</span>
        </p>
        {v && (
          <p className="mt-1 text-sm text-tinta-suave">
            Próximo viaje: {dia} {v.hora} · {v.conductor ? `conduce ${nombreCorto(v.conductor)}` : v.inapto ? `${nombreCorto(v.inapto)} ya no puede conducir` : "Sin conductor asignado"}
          </p>
        )}
      </div>
      {enlace && <ChevronRight size={22} className="shrink-0 text-tinta-suave" aria-hidden />}
    </>
  );
  const clases = "flex items-center gap-2 rounded-2xl bg-white p-4 shadow-sm";
  return enlace ? (
    <Link href={`/trayectos/${g.id}`} className={`${clases} min-h-11 hover:bg-marca-suave`}>
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}

export default function Trayectos() {
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const usuario = usuarioActual(data, usuarioId);
  const yo = familiaDeUsuario(data, usuario);
  const grupos = gruposVisibles(data, usuarioId);

  return (
    <>
      <title>Trayectos · KidsGo</title>
      <h1 className="text-2xl font-bold">Trayectos</h1>
      {grupos.length === 0 ? (
        yo && yo.estado !== "validada" ? <AvisoEstado estado={yo.estado} contexto="trayectos" /> : <p className="mt-4 text-tinta-suave">Aún no tienes grupos de trayecto.</p>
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
