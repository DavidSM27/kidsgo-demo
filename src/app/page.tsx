"use client";

import Link from "next/link";
import { Car } from "lucide-react";
import { useRedirigirSiSesion } from "@/lib/sesion";
import SelectorEntrarComo from "@/components/SelectorEntrarComo";

export default function Bienvenida() {
  const listo = useRedirigirSiSesion();
  if (!listo) return null;

  return (
    <main className="flex-1 overflow-y-auto px-6 py-10">
      <title>Bienvenida · KidsGo</title>
      <div className="flex flex-col items-center text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-marca text-white shadow-md">
          <Car size={40} aria-hidden />
        </div>
        <h1 className="mt-4 text-4xl font-extrabold text-marca-oscuro">KidsGo</h1>
        <p className="mt-2 text-lg text-tinta-suave">Comparte el camino al cole con familias de confianza.</p>
        <p className="mt-3 rounded-full bg-acento/30 px-3 py-1 text-sm font-medium">Demo con datos ficticios</p>
        <div className="mt-6 flex w-full flex-col gap-3">
          <Link href="/registro" className="boton min-h-12 text-lg">
            Crear cuenta
          </Link>
          <Link href="/entrar" className="boton-secundario min-h-12 text-lg">
            Entrar
          </Link>
        </div>
      </div>
      <div className="mt-10">
        <SelectorEntrarComo />
      </div>
    </main>
  );
}
