import { colorGomet } from "@/lib/gomet";
import type { Recuento } from "@/lib/acceso";

/** Gomets de 20 px con hueco de 4: caben 13 en los 318 px útiles de un móvil de 390; con más, se pone «+N». */
const MAX_PUNTOS = 12;

/** Viajes hechos y asignados de cada familia del grupo; destaca a la propia. */
export default function RecuentoViajes({ recuento, nombre, yoId }: { recuento: Recuento[]; nombre: (id: string) => string; yoId?: string }) {
  return (
    <section aria-labelledby="recuento" className="tarjeta mt-4 p-4">
      <h2 id="recuento" className="subtitulo">Reparto de viajes</h2>
      <ul className="mt-3 flex flex-col gap-4">
        {recuento.map((r) => {
          const total = r.completados + r.pendientes;
          const cabe = total > MAX_PUNTOS ? MAX_PUNTOS - 1 : total; // deja sitio al «+N»
          const hechos = Math.min(r.completados, cabe);
          return (
            <li key={r.familiaId}>
              <p className="flex flex-wrap items-center gap-x-2 text-sm">
                <span className="font-semibold">{nombre(r.familiaId)}</span>
                {r.familiaId === yoId && <span className="rounded-full bg-accion-suave px-2 py-0.5 text-xs font-bold text-accion-oscuro">Tú</span>}
                <span className="cifras ml-auto text-tinta-suave">{r.completados} hechos · {r.pendientes} por hacer</span>
              </p>
              <div aria-hidden className="mt-1.5 flex items-center gap-1">
                {Array.from({ length: cabe }, (_, i) =>
                  i < hechos ? (
                    <span key={i} className="size-5 shrink-0 rounded-full" style={{ background: colorGomet(r.familiaId).fondo }} />
                  ) : (
                    <span key={i} className="size-5 shrink-0 rounded-full border-2 border-dashed border-tinta-suave" />
                  ),
                )}
                {total > cabe && <span className="cifras text-xs font-semibold text-tinta-suave">+{total - cabe}</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
