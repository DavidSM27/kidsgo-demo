import Link from "next/link";
import { CircleCheck, Clock, QrCode, TriangleAlert } from "lucide-react";
import { mensajeEstado, type ContextoEstado } from "@/lib/estado";
import type { EstadoFamilia } from "@/lib/types";

const TONO = {
  info: { caja: "bg-accion-suave", Icono: QrCode, titulo: "Un paso más" },
  aviso: { caja: "bg-aviso-suave", Icono: Clock, titulo: "Solicitud en revisión" },
  error: { caja: "bg-error-suave", Icono: TriangleAlert, titulo: "Sin acceso por ahora" },
} as const;

/** Aviso del estado de la familia (pendiente, sin solicitud, rechazada o baja): qué pasa y cuál es el siguiente paso. */
export default function AvisoEstado({ estado, contexto, className = "mt-4" }: { estado: EstadoFamilia; contexto: ContextoEstado; className?: string }) {
  const m = mensajeEstado(estado, contexto);
  if (!m) return null;
  const t = estado === "validada" ? { caja: "bg-ok-suave", Icono: CircleCheck, titulo: "Todo en orden" } : TONO[m.tono];
  const Icono = t.Icono;
  const titulo = estado === "sin_solicitud" ? "Falta unirte a tu colegio" : estado === "rechazada" ? "Solicitud no validada" : estado === "baja" ? "Tu familia está de baja" : t.titulo;
  return (
    <div className={`${className} rounded-2xl border-2 border-linea p-4 ${t.caja}`}>
      <p className="subtitulo flex items-center gap-2"><Icono size={22} className="shrink-0" aria-hidden /> {titulo}</p>
      <p role="status" className="mt-2">{m.texto}</p>
      {estado === "pendiente" && <p className="mt-2 text-sm text-tinta-suave">El tiempo depende de cada colegio. En cuanto la valide, lo verás aquí.</p>}
      {m.enlace && <Link href={m.enlace.href} className="boton mt-3 w-full">{m.enlace.texto}</Link>}
      {estado === "pendiente" && contexto !== "perfil" && <Link href="/perfil" className="boton-secundario mt-3 w-full">Revisar mi perfil</Link>}
    </div>
  );
}
