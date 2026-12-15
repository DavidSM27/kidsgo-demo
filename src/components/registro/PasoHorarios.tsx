import type { Dia } from "@/lib/types";
import { ayuda, DIAS, entradaCls, type DiaForm, type PasoProps } from "./comun";

interface Props extends PasoProps {
  horarios: Record<Dia, DiaForm>;
  onHorarios: (h: Record<Dia, DiaForm>) => void;
}

export default function PasoHorarios({ horarios, onHorarios, errores, limpiar }: Props) {
  const setDia = (d: Dia, c: Partial<DiaForm>) => onHorarios({ ...horarios, [d]: { ...horarios[d], ...c } });
  const mismoHorario = () => {
    const base = horarios[DIAS.find((d) => horarios[d.id].activo)?.id ?? "lun"];
    onHorarios(Object.fromEntries(DIAS.map((d) => [d.id, { ...horarios[d.id], entrada: base.entrada, salida: base.salida }])) as Record<Dia, DiaForm>);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-tinta-suave">Hora de entrada y de salida del colegio. Desactiva los días que no necesitas.</p>
      <button type="button" onClick={mismoHorario} className="boton-secundario min-h-12 text-lg">Mismo horario todos los días</button>
      {errores.horarios && <p id="horarios-error" role="alert" className="text-sm font-medium text-red-700">{errores.horarios}</p>}
      {DIAS.map((d) => {
        const h = horarios[d.id];
        return (
          <div key={d.id} className="rounded-2xl bg-white p-3 shadow-sm">
            <label className="flex min-h-11 items-center gap-3 font-semibold">
              <input type="checkbox" checked={h.activo} onChange={(e) => { setDia(d.id, { activo: e.target.checked }); limpiar("horarios", `h-${d.id}`); }} className="h-5 w-5 accent-marca" id={`${d.id}-activo`} {...ayuda("horarios", errores)} />
              {d.nombre}
            </label>
            {h.activo && (
              <div className="mt-1 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${d.id}-entrada`} className="text-sm">Entrada</label>
                  <input id={`${d.id}-entrada`} type="time" value={h.entrada} onChange={(e) => { setDia(d.id, { entrada: e.target.value }); limpiar(`h-${d.id}`); }} className={entradaCls} {...ayuda(`h-${d.id}`, errores)} />
                </div>
                <div>
                  <label htmlFor={`${d.id}-salida`} className="text-sm">Salida</label>
                  <input id={`${d.id}-salida`} type="time" value={h.salida} onChange={(e) => { setDia(d.id, { salida: e.target.value }); limpiar(`h-${d.id}`); }} className={entradaCls} {...ayuda(`h-${d.id}`, errores)} />
                </div>
                {errores[`h-${d.id}`] && <p id={`h-${d.id}-error`} role="alert" className="col-span-2 text-sm font-medium text-red-700">{errores[`h-${d.id}`]}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
