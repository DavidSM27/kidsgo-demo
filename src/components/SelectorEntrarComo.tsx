"use client";

import { useEffect, useState } from "react";
import { School } from "lucide-react";
import Gomet from "@/components/Gomet";
import { useStore } from "@/lib/store";
import type { CuentaDemo } from "@/lib/acceso";
import { useOcupado } from "@/lib/useOcupado";

/** Selector rápido "Entrar como…" para la presentación. */
export default function SelectorEntrarComo() {
  const entrarComo = useStore((s) => s.entrarComo);
  const [cuentas, setCuentas] = useState<CuentaDemo[] | null>(null);
  const [error, setError] = useState("");
  const [ocupado, ejecutar] = useOcupado();

  useEffect(() => {
    let vigente = true;
    fetch("/api/cuentas-demo", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<CuentaDemo[]>) : Promise.reject(new Error("cuentas"))))
      .then((c) => vigente && setCuentas(c))
      .catch(() => vigente && setError("No se han podido cargar las cuentas de ejemplo. Recarga la página."));
    return () => {
      vigente = false;
    };
  }, []);

  const entrar = (usuarioId: string) =>
    ejecutar(async () => {
      const r = await entrarComo(usuarioId);
      setError(r.error ?? "");
    });
  const colegios = [...new Set((cuentas ?? []).map((c) => c.colegioNombre))];

  return (
    <section aria-labelledby="entrar-como">
      <h2 id="entrar-como" className="subtitulo">Entrar como…</h2>
      <p className="text-sm text-tinta-suave">Acceso rápido para la presentación. Elige una familia y entra sin contraseña.</p>
      {!cuentas && !error && <p role="status" className="mt-3 text-tinta-suave">Cargando cuentas…</p>}
      {error && <p role="alert" className="mt-3 font-medium text-error">{error}</p>}
      {colegios.map((nombre, ci) => {
        const delColegio = (cuentas ?? []).filter((c) => c.colegioNombre === nombre);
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
            <h3 className="font-semibold">{nombre}</h3>
            <ul className="tarjeta mt-2 flex flex-col p-1">
              {elegidas.map((c) => {
                const admin = c.etiqueta === "Administración";
                const papel = admin ? "Administración del colegio" : c.etiqueta === "Pendiente" ? "Solicitud pendiente" : c.etiqueta === "Sin solicitud" ? "Sin solicitud todavía" : c.usuarioId === "usr-fam-1-10" ? "Documentos en revisión" : "Familia";
                return (
                  <li key={c.usuarioId} className="border-t-2 border-linea first:border-t-0">
                    <button type="button" aria-disabled={ocupado || undefined} onClick={() => entrar(c.usuarioId)} className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-accion-suave aria-disabled:opacity-50">
                      {admin ? (
                        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tinta text-white"><School size={20} /></span>
                      ) : (
                        <Gomet id={c.usuarioId.replace(/^usr-/, "")} nombre={c.nombre} size="md" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{c.nombre}</span>
                        <span className="block text-sm text-tinta-suave">{papel}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
