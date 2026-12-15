"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import CabeceraAtras from "@/components/CabeceraAtras";
import EnlaceChatGrupo from "@/components/chat/EnlaceChatGrupo";
import Pestanas from "@/components/Pestanas";
import FamiliasGrupo from "@/components/trayecto/FamiliasGrupo";
import RutaGrupo from "@/components/trayecto/RutaGrupo";
import SemanaGrupo from "@/components/trayecto/SemanaGrupo";
import { useStore } from "@/lib/store";
import { familiaDeUsuario, grupoVisible, miembrosDeGrupo, usuarioActual } from "@/lib/acceso";

type Pestana = "semana" | "ruta" | "familias";
const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: "semana", texto: "Semana" },
  { id: "ruta", texto: "Ruta" },
  { id: "familias", texto: "Familias" },
];

export default function Trayecto() {
  const { id } = useParams<{ id: string }>();
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const [pestana, setPestana] = useState<Pestana>("semana");
  const [semana, setSemana] = useState(0); // aquí para no perderla al cambiar de pestaña
  const grupo = grupoVisible(data, usuarioId, id);
  const colegio = grupo && data.colegios.find((c) => c.id === grupo.colegioId);

  if (!grupo || !colegio) {
    return (
      <>
        <title>Trayecto · KidsGo</title>
        <h1 className="text-2xl font-bold">No tienes acceso a este trayecto</h1>
        <Link href="/trayectos" className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-2xl border-2 border-marca px-4 font-semibold text-marca-oscuro hover:bg-marca-suave">
          <ArrowLeft size={18} aria-hidden /> Volver a Trayectos
        </Link>
      </>
    );
  }

  return (
    <>
      <title>{`${grupo.nombre} · KidsGo`}</title>
      <CabeceraAtras
        href="/trayectos"
        titulo={grupo.nombre}
        accion={<EnlaceChatGrupo grupoId={grupo.id} className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-marca-oscuro hover:bg-marca-suave" />}
      />
      <Pestanas etiqueta="Secciones del trayecto" idBase="trayecto" pestanas={PESTANAS} activa={pestana} onCambiar={setPestana}>
        {pestana === "semana" && <SemanaGrupo grupo={grupo} semana={semana} onSemana={setSemana} />}
        {pestana === "ruta" && <RutaGrupo grupo={grupo} colegio={{ ubicacion: colegio.ubicacion, nombre: colegio.nombre }} />}
        {pestana === "familias" && <FamiliasGrupo data={data} grupo={grupo} miembros={miembrosDeGrupo(data, usuarioId, grupo.id)} yoId={familiaDeUsuario(data, usuarioActual(data, usuarioId))?.id} />}
      </Pestanas>
    </>
  );
}
