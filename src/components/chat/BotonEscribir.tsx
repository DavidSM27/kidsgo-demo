"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { familiaDeUsuario, usuarioActual } from "@/lib/acceso";
import { idConversacionDm, puedeVerConversacion } from "@/lib/chat";

/** Abre (o empieza) el chat directo con otra familia. No se muestra si no se puede escribir a esa familia. */
export default function BotonEscribir({ familiaId, className = "boton-secundario" }: { familiaId: string; className?: string }) {
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  if (!yo || yo.id === familiaId) return null;
  const id = idConversacionDm(yo.id, familiaId);
  if (!puedeVerConversacion(data, usuarioId, id)) return null;
  return (
    <Link href={`/chat/${encodeURIComponent(id)}`} className={className}>
      <MessageCircle size={18} aria-hidden /> Escribir
    </Link>
  );
}
