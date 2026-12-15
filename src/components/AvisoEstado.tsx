import Link from "next/link";
import { mensajeEstado, type ContextoEstado } from "@/lib/estado";
import type { EstadoFamilia } from "@/lib/types";

const TONO = { info: "bg-marca-suave text-marca-oscuro", aviso: "bg-acento/30", error: "bg-red-50 text-red-800" } as const;

/** Aviso del estado de la familia (pendiente, sin solicitud, rechazada o baja), con enlace a /unirse cuando procede. */
export default function AvisoEstado({ estado, contexto, className = "mt-4" }: { estado: EstadoFamilia; contexto: ContextoEstado; className?: string }) {
  const m = mensajeEstado(estado, contexto);
  if (!m) return null;
  return (
    <div className={`${className} rounded-2xl p-4 ${TONO[m.tono]}`}>
      <p role="status" className="font-medium">{m.texto}</p>
      {m.enlace && <Link href={m.enlace.href} className="boton mt-3 w-full">{m.enlace.texto}</Link>}
    </div>
  );
}
