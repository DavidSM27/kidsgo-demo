import SelectorPunto from "@/components/mapa/SelectorPunto";
import type { LatLng } from "@/lib/types";
import type { PasoProps } from "./comun";

interface Props extends PasoProps {
  centro: LatLng;
  casa: LatLng | null;
  onCasa: (p: LatLng) => void;
}

export default function PasoZona({ centro, casa, onCasa, errores, limpiar }: Props) {
  return (
    <div>
      <p className="mb-3 text-sm text-tinta-suave">Toca el mapa para marcar dónde vives. <strong>Solo se comparte una zona aproximada.</strong></p>
      <SelectorPunto centro={centro} valor={casa} onChange={(p) => { onCasa(p); limpiar("casa"); }} describedBy={errores.casa ? "casa-error" : undefined} />
      {casa && <p className="mt-2 text-sm text-tinta-suave">Zona marcada. Toca otro punto para moverla.</p>}
      {errores.casa && <p id="casa-error" role="alert" className="mt-2 text-sm font-medium text-red-700">{errores.casa}</p>}
    </div>
  );
}
