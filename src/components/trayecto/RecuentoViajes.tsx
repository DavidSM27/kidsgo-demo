import type { Recuento } from "@/lib/acceso";

/** Viajes hechos y asignados de cada familia del grupo; destaca a la propia. */
export default function RecuentoViajes({ recuento, nombre, yoId }: { recuento: Recuento[]; nombre: (id: string) => string; yoId?: string }) {
  const max = Math.max(1, ...recuento.map((r) => r.completados + r.pendientes));
  return (
    <section aria-labelledby="recuento" className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
      <h2 id="recuento" className="font-semibold">Recuento de viajes</h2>
      <ul className="mt-2 flex flex-col gap-3">
        {recuento.map((r) => (
          <li key={r.familiaId}>
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">{nombre(r.familiaId)}</span>
              {r.familiaId === yoId && <span className="rounded-full bg-marca-suave px-2 py-0.5 text-xs font-bold text-marca-oscuro">Tú</span>}
              <span className="ml-auto text-tinta-suave">{r.completados} hechos · {r.pendientes} asignados</span>
            </p>
            <div aria-hidden className="mt-1 flex h-2 overflow-hidden rounded-full bg-black/10">
              <span className="bg-marca" style={{ width: `${(r.completados / max) * 100}%` }} />
              <span className="bg-acento" style={{ width: `${(r.pendientes / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
