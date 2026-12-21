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
import { useData, useStore } from "@/lib/store";
import { familiaDeUsuario, grupoVisible, miembrosDeGrupo, usuarioActual } from "@/lib/acceso";
import { nombreGrupo } from "@/lib/grupo";

type Pestana = "semana" | "ruta" | "familias";
const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: "semana", texto: "Semana" },
  { id: "ruta", texto: "Ruta" },
  { id: "familias", texto: "Familias" },
];

export default function Trayecto() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const [pestana, setPestana] = useState<Pestana>("semana");
  const [semana, setSemana] = useState(0); // aquí para no perderla al cambiar de pestaña
  const grupo = grupoVisible(data, usuarioId, id);
  const colegio = grupo && data.colegios.find((c) => c.id === grupo.colegioId);

  if (!grupo || !colegio) {
    return (
      <>
        <title>Trayecto · KidsGo</title>
        <h1 className="titulo">No tienes acceso a este trayecto</h1>
        <Link href="/trayectos" className="boton-secundario mt-4">
          <ArrowLeft size={18} aria-hidden /> Volver a Trayectos
        </Link>
      </>
    );
  }

  return (
    <>
      <title>{`${nombreGrupo(grupo)} · KidsGo`}</title>
      <CabeceraAtras
        href="/trayectos"
        titulo={nombreGrupo(grupo)}
        accion={<EnlaceChatGrupo grupoId={grupo.id} soloIcono className="boton-texto size-12 shrink-0 px-0" />}
      />
      <Pestanas etiqueta="Secciones del trayecto" idBase="trayecto" pestanas={PESTANAS} activa={pestana} onCambiar={setPestana}>
        {pestana === "semana" && <SemanaGrupo grupo={grupo} semana={semana} onSemana={setSemana} />}
        {pestana === "ruta" && <RutaGrupo grupo={grupo} colegio={{ ubicacion: colegio.ubicacion, nombre: colegio.nombre }} />}
        {pestana === "familias" && <FamiliasGrupo data={data} grupo={grupo} miembros={miembrosDeGrupo(data, usuarioId, grupo.id)} yoId={familiaDeUsuario(data, usuarioActual(data, usuarioId))?.id} />}
      </Pestanas>
    </>
  );
}
