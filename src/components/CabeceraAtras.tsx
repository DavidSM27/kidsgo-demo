import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface Props {
  /** Destino fijo de "Atrás" (no depende del historial). */
  href: string;
  titulo: string;
  subtitulo?: string;
  /** Gomet (u otro adorno) junto al título. */
  gomet?: React.ReactNode;
  /** Elemento a la derecha (enlace o botón). */
  accion?: React.ReactNode;
  className?: string;
}

/** Cabecera con botón Atrás y el h1 de la pantalla. */
export default function CabeceraAtras({ href, titulo, subtitulo, gomet, accion, className = "" }: Props) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Link href={href} aria-label="Atrás" className="-ml-2 flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl hover:bg-accion-suave">
        <ArrowLeft size={24} aria-hidden />
      </Link>
      {gomet}
      <div className="min-w-0 flex-1">
        <h1 className="text-balance break-words text-xl font-bold leading-tight">{titulo}</h1>
        {subtitulo && <p className="text-sm text-tinta-suave">{subtitulo}</p>}
      </div>
      {accion}
    </div>
  );
}
