import { LETRA_DIA, leerFecha, NOMBRE_DIA, sumarDias } from "@/lib/fechas";
import { DIAS_LABORABLES } from "@/lib/types";
import type { Dia, Grupo, Tramo } from "@/lib/types";

export interface ColumnaTablero {
  dia: Dia;
  fecha: string;
  numero: number;
  hoy: boolean;
  /** El grupo hace trayecto ese día. */
  activa: boolean;
}

export const columnasSemana = (grupo: Grupo, lunes: string, hoy: string): ColumnaTablero[] =>
  DIAS_LABORABLES.map((dia, i) => {
    const fecha = sumarDias(lunes, i);
    return { dia, fecha, numero: leerFecha(fecha).getDate(), hoy: fecha === hoy, activa: grupo.dias.includes(dia) };
  });

const TRAMOS: Tramo[] = ["ida", "vuelta"];

/** El tablero de la clase: días de lunes a viernes por franja (ida y vuelta), con una celda por conductor. Hoy lleva un marco. */
export default function Tablero({ columnas, celda, horas, etiqueta }: { columnas: ColumnaTablero[]; celda: (c: ColumnaTablero, tramo: Tramo) => React.ReactNode; horas?: Record<Tramo, string>; etiqueta: string }) {
  return (
    <table aria-label={etiqueta} className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-0">
      <thead>
        <tr>
          <td className="w-12" />
          {columnas.map((c) => (
            <th key={c.dia} scope="col" className={`px-0.5 pb-1 pt-1.5 text-center font-semibold ${c.hoy ? "rounded-t-xl border-x-2 border-t-2 border-accion bg-accion-suave" : ""} ${c.activa ? "" : "text-tinta-suave"}`}>
              <span aria-hidden className="block text-sm leading-none">{LETRA_DIA[c.dia]}</span>
              <span aria-hidden className="cifras block text-xs font-normal leading-tight">{c.numero}</span>
              <span className="sr-only">{NOMBRE_DIA[c.dia]} {c.numero}{c.hoy ? ", hoy" : ""}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {TRAMOS.map((tramo, k) => (
          <tr key={tramo}>
            <th scope="row" className="pr-1 text-left text-xs font-semibold leading-tight text-tinta-suave">
              {tramo === "ida" ? "Ida" : "Vuelta"}
              {horas && <span className="block font-normal">{horas[tramo]}</span>}
            </th>
            {columnas.map((c) => (
              <td key={c.dia} className={`h-14 p-0.5 text-center align-middle ${c.hoy ? `border-x-2 border-accion bg-accion-suave ${k === TRAMOS.length - 1 ? "rounded-b-xl border-b-2" : ""}` : ""}`}>
                {c.activa ? celda(c, tramo) : <span aria-hidden className="text-tinta-suave">–</span>}
                {!c.activa && <span className="sr-only">Sin trayecto</span>}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
