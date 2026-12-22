import { Minus, Plus } from "lucide-react";
import { ayuda, type PasoProps } from "./comun";

interface Props extends PasoProps {
  coche: boolean | null;
  plazas: number;
  onCoche: (v: boolean) => void;
  onPlazas: (n: number) => void;
}

export default function PasoCoche({ coche, plazas, onCoche, onPlazas, errores, limpiar }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="¿Tienes coche?" {...ayuda("coche", errores)}>
        {[true, false].map((v) => (
          <button key={String(v)} id={v ? "coche-si" : "coche-no"} type="button" aria-pressed={coche === v} onClick={() => { onCoche(v); limpiar("coche"); }} className={`min-h-14 rounded-xl border-2 px-4 text-lg font-semibold ${coche === v ? "border-accion bg-accion text-white" : "border-linea bg-white text-tinta hover:bg-accion-suave"}`}>
            {v ? "Sí" : "No"}
          </button>
        ))}
      </div>
      {errores.coche && <p id="coche-error" role="alert" className="text-sm font-medium text-error">{errores.coche}</p>}
      {coche && (
        <div>
          <span id="plazas-label" className="font-medium">Plazas libres para otros niños</span>
          <div className="mt-2 flex items-center gap-4" role="group" aria-labelledby="plazas-label">
            <button type="button" aria-label="Menos plazas" disabled={plazas <= 1} onClick={() => onPlazas(plazas - 1)} className="flex min-h-12 min-w-12 items-center justify-center rounded-xl border-2 border-accion text-accion-oscuro disabled:opacity-40"><Minus size={20} aria-hidden /></button>
            <output aria-live="polite" className="w-8 text-center titulo">{plazas}</output>
            <button type="button" aria-label="Más plazas" disabled={plazas >= 6} onClick={() => onPlazas(plazas + 1)} className="flex min-h-12 min-w-12 items-center justify-center rounded-xl border-2 border-accion text-accion-oscuro disabled:opacity-40"><Plus size={20} aria-hidden /></button>
          </div>
        </div>
      )}
    </div>
  );
}
