import { Plus, Trash2 } from "lucide-react";
import { CURSOS } from "@/lib/cursos";
import { ayuda, Campo, entradaCls, type Errores, type HijoForm, type PasoProps } from "./comun";
import { MAX_HIJOS } from "@/lib/registro";

interface Props extends PasoProps {
  hijos: HijoForm[];
  onHijos: (h: HijoForm[]) => void;
  /** Sustituye todos los errores (al quitar un hijo se borran los de los hijos). */
  onErrores: (f: (e: Errores) => Errores) => void;
}

export default function PasoHijos({ hijos, onHijos, onErrores, errores, limpiar }: Props) {
  const setHijo = (i: number, c: Partial<HijoForm>) => onHijos(hijos.map((h, k) => (k === i ? { ...h, ...c } : h)));
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-tinta-suave">Solo necesitamos el nombre y el curso.</p>
      {hijos.map((h, i) => (
        <div key={i} className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Hijo/a {i + 1}</h2>
            {hijos.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  onHijos(hijos.filter((_, k) => k !== i));
                  onErrores((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith("hijo-"))));
                }}
                aria-label={`Quitar hijo/a ${i + 1}`}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-red-700 hover:bg-red-50"
              >
                <Trash2 size={20} aria-hidden />
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-col gap-3">
            <Campo id={`hijo-${i}-nombre`} label="Nombre" error={errores[`hijo-${i}-nombre`]}>
              <input id={`hijo-${i}-nombre`} value={h.nombre} onChange={(e) => { setHijo(i, { nombre: e.target.value }); limpiar(`hijo-${i}-nombre`); }} className={entradaCls} {...ayuda(`hijo-${i}-nombre`, errores)} />
            </Campo>
            <Campo id={`hijo-${i}-curso`} label="Curso" error={errores[`hijo-${i}-curso`]}>
              <select id={`hijo-${i}-curso`} value={h.curso} onChange={(e) => { setHijo(i, { curso: e.target.value }); limpiar(`hijo-${i}-curso`); }} className={entradaCls} {...ayuda(`hijo-${i}-curso`, errores)}>
                <option value="">Elige el curso…</option>
                {CURSOS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Campo>
          </div>
        </div>
      ))}
      {hijos.length < MAX_HIJOS && (
        <button type="button" onClick={() => onHijos([...hijos, { nombre: "", curso: "" }])} className="boton-secundario min-h-12 text-lg">
          <Plus size={20} aria-hidden /> Añadir otro hijo/a
        </button>
      )}
    </div>
  );
}
