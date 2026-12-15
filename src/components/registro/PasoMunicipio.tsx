import type { Municipio } from "@/lib/types";
import { ayuda, Campo, entradaCls, type PasoProps } from "./comun";

interface Props extends PasoProps {
  municipios: Municipio[];
  valor: string;
  onCambio: (v: string) => void;
}

export default function PasoMunicipio({ municipios, valor, onCambio, errores, limpiar }: Props) {
  return (
    <div>
      <Campo id="municipio" label="Municipio" error={errores.municipio}>
        <select id="municipio" value={valor} onChange={(e) => { onCambio(e.target.value); limpiar("municipio"); }} className={entradaCls} {...ayuda("municipio", errores)}>
          <option value="">Elige uno…</option>
          {municipios.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
      </Campo>
    </div>
  );
}
