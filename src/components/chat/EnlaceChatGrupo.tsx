"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { puedeVerConversacion } from "@/lib/chat";

/** Enlace al chat de un trayecto. No se muestra a quien no es miembro. */
export default function EnlaceChatGrupo({ grupoId, className = "boton-secundario", soloIcono = false }: { grupoId: string; className?: string; soloIcono?: boolean }) {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const id = `grupo:${grupoId}`;
  if (!puedeVerConversacion(data, usuarioId, id)) return null;
  return (
    <Link href={`/chat/${encodeURIComponent(id)}`} className={className}>
      <MessageCircle size={soloIcono ? 22 : 18} aria-hidden /> <span className={soloIcono ? "sr-only" : undefined}>Chat del grupo</span>
    </Link>
  );
}
