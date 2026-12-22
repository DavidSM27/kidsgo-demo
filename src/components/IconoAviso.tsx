import { Car, Home, School } from "lucide-react";
import type { TipoAviso } from "@/lib/types";

const ICONOS = { recogido: Car, recogido_vuelta: Car, llegada_colegio: School, llegada_casa: Home } as const;

/** Icono decorativo de un aviso según su tipo (el texto ya dice lo mismo). */
export default function IconoAviso({ tipo, size = 20 }: { tipo: TipoAviso; size?: number }) {
  const Icono = ICONOS[tipo];
  return <Icono size={size} aria-hidden />;
}
