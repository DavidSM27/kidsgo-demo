"use client";

import Link from "next/link";
import { useRedirigirSiSesion } from "@/lib/sesion";
import { useStore } from "@/lib/store";
import Logo from "@/components/Logo";
import SelectorEntrarComo from "@/components/SelectorEntrarComo";
import TableroEjemplo from "@/components/TableroEjemplo";

export default function Bienvenida() {
  const listo = useRedirigirSiSesion();
  const sesionTerminada = useStore((s) => s.sesionTerminada);
  if (!listo) return null;

  return (
    <main className="flex-1 overflow-y-auto">
      <title>Bienvenida · KidsGo</title>
      <div className="bg-tinta px-5 pb-5 pt-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <Logo />
          <p className="rounded-full bg-gomet-amarillo px-3 py-1 text-xs font-semibold text-tinta">Demo con datos ficticios</p>
        </div>
        <h1 className="titulo mt-5">Comparte el camino al cole con familias de confianza</h1>
        <p className="mt-2 text-white/85">Las familias de tu colegio se turnan para llevar a los niños. Cada semana, a la vista de todos.</p>
      </div>
      <div className="px-5 py-5">
        {sesionTerminada && <p role="status" className="mb-4 rounded-2xl bg-error-suave px-4 py-3 font-medium text-error">Tu sesión ha terminado. Vuelve a entrar.</p>}
        <TableroEjemplo />
        <p className="mt-2 text-sm text-tinta-suave">Cada círculo es una familia. El de línea discontinua es un hueco libre: lo puede cubrir cualquiera del grupo.</p>
        <div className="mt-5 flex flex-col gap-3">
          <Link href="/registro" className="boton text-lg">Crear cuenta</Link>
          <Link href="/entrar" className="boton-secundario text-lg">Entrar</Link>
        </div>
        <div className="mt-8">
          <SelectorEntrarComo />
        </div>
      </div>
    </main>
  );
}
