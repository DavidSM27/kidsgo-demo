"use client";

import { useStore } from "@/lib/store";
import { cuentasDemo } from "@/lib/acceso";

/** Selector rápido "Entrar como…" para la presentación. */
export default function SelectorEntrarComo() {
  const data = useStore((s) => s.data);
  const entrarComo = useStore((s) => s.entrarComo);
  const cuentas = cuentasDemo(data);
  const colegios = [...new Set(cuentas.map((c) => c.colegioNombre))];

  return (
    <section aria-labelledby="entrar-como">
      <h2 id="entrar-como" className="text-xl font-bold">Entrar como…</h2>
      <p className="text-sm text-tinta-suave">Acceso rápido para la presentación.</p>
      {colegios.map((nombre, ci) => {
        const delColegio = cuentas.filter((c) => c.colegioNombre === nombre);
        const elegidas = [
          ...delColegio.filter((c) => c.etiqueta === "Administración"),
          ...delColegio.filter((c) => c.etiqueta === "Familia").slice(0, 3),
          // Familia con documentos en revisión (ver seed): para probar la verificación.
          ...delColegio.filter((c) => c.usuarioId === "usr-fam-1-10"),
          ...delColegio.filter((c) => c.etiqueta === "Pendiente").slice(0, ci === 0 ? 1 : 0),
          ...delColegio.filter((c) => c.etiqueta === "Sin solicitud").slice(0, 1),
        ];
        return (
          <div key={nombre} className="mt-5">
            <h3 className="font-semibold text-marca-oscuro">{nombre}</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {elegidas.map((c) => (
                <li key={c.usuarioId}>
                  <button onClick={() => entrarComo(c.usuarioId)} className="min-h-11 w-full rounded-xl bg-white px-4 py-2 text-left shadow-sm hover:bg-marca-suave">
                    <span className="font-medium">{c.nombre}</span>{" "}
                    {c.etiqueta === "Pendiente" || c.etiqueta === "Sin solicitud" ? (
                      <span className="ml-1 rounded-full bg-acento px-2 py-0.5 text-xs font-semibold">{c.etiqueta}</span>
                    ) : c.usuarioId === "usr-fam-1-10" ? (
                      <span className="ml-1 rounded-full bg-acento px-2 py-0.5 text-xs font-semibold">Docs. en revisión</span>
                    ) : c.etiqueta === "Administración" ? (
                      <span className="ml-1 text-sm text-tinta-suave">Administración</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
