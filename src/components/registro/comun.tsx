import type { Dia } from "@/lib/types";

export const DIAS: { id: Dia; nombre: string }[] = [
  { id: "lun", nombre: "Lunes" },
  { id: "mar", nombre: "Martes" },
  { id: "mie", nombre: "Miércoles" },
  { id: "jue", nombre: "Jueves" },
  { id: "vie", nombre: "Viernes" },
];
export type HijoForm = { nombre: string; curso: string };
export type DiaForm = { activo: boolean; entrada: string; salida: string };
export type Errores = Record<string, string>;

/** Lo que reciben todos los pasos: errores del paso y cómo borrar los de un campo al editarlo. */
export interface PasoProps {
  errores: Errores;
  limpiar: (...claves: string[]) => void;
}

export const entradaCls = "campo mt-1";

export function Campo({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="font-semibold">{label}</label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-error">{error}</p>}
    </div>
  );
}

export const ayuda = (id: string, e: Errores) => ({ "aria-invalid": !!e[id] || undefined, "aria-describedby": e[id] ? `${id}-error` : undefined });
