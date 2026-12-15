"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { puedeVerConversacion } from "@/lib/chat";

/** Enlace al chat de un trayecto. No se muestra a quien no es miembro. */
export default function EnlaceChatGrupo({ grupoId, className = "boton-secundario" }: { grupoId: string; className?: string }) {
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const id = `grupo:${grupoId}`;
  if (!puedeVerConversacion(data, usuarioId, id)) return null;
  return (
    <Link href={`/chat/${encodeURIComponent(id)}`} className={className}>
      <MessageCircle size={18} aria-hidden /> Chat del grupo
    </Link>
  );
}
