import type { Colegio } from "@/lib/types";
import { ayuda, Campo, entradaCls, type PasoProps } from "./comun";

interface Props extends PasoProps {
  colegios: Colegio[];
  valor: string;
  onCambio: (v: string) => void;
}

export default function PasoColegio({ colegios, valor, onCambio, errores, limpiar }: Props) {
  return (
    <div>
      <Campo id="colegio" label="Colegio" error={errores.colegio}>
        <select id="colegio" value={valor} onChange={(e) => { onCambio(e.target.value); limpiar("colegio"); }} className={entradaCls} {...ayuda("colegio", errores)}>
          <option value="">Elige uno…</option>
          {colegios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </Campo>
    </div>
  );
}
