"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useRedirigirSiSesion } from "@/lib/sesion";
import { useOcupado } from "@/lib/useOcupado";
import SelectorEntrarComo from "@/components/SelectorEntrarComo";

export default function Entrar() {
  const listo = useRedirigirSiSesion();
  const entrarConClave = useStore((s) => s.entrarConClave);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [ocupado, ejecutar] = useOcupado();

  if (!listo) return null;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => setError((await entrarConClave(email, password)).error ?? ""));
  };

  return (
    <main className="flex-1 overflow-y-auto px-6 py-8">
      <title>Entrar · KidsGo</title>
      <Link href="/" className="inline-flex min-h-11 items-center text-marca-oscuro underline">Volver</Link>
      <h1 className="text-2xl font-bold">Entrar</h1>
      <p className="mt-2 rounded-xl bg-acento/30 px-3 py-2 text-sm font-medium">Demo: usa datos inventados</p>
      <form onSubmit={enviar} className="mt-4 flex flex-col gap-4">
        <div>
          <label htmlFor="email" className="font-medium">Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-black/20 bg-white px-3" />
        </div>
        <div>
          <label htmlFor="password" className="font-medium">Contraseña</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-black/20 bg-white px-3" />
        </div>
        {error && <p role="alert" className="font-medium text-red-700">{error}</p>}
        <button type="submit" aria-disabled={ocupado || undefined} className="boton min-h-12 text-lg">{ocupado ? "Entrando…" : "Entrar"}</button>
      </form>
      <div className="mt-10">
        <SelectorEntrarComo />
      </div>
    </main>
  );
}
