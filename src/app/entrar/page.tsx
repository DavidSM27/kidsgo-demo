"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
    <main className="flex-1 overflow-y-auto px-5 py-5">
      <title>Entrar · KidsGo</title>
      <Link href="/" className="boton-texto -ml-3 w-fit"><ArrowLeft size={20} aria-hidden /> Atrás</Link>
      <h1 className="titulo">Entrar</h1>
      <p className="mt-2 w-fit rounded-full bg-aviso-suave px-3 py-1 text-sm font-medium text-aviso-texto">Demo con datos ficticios</p>
      <form onSubmit={enviar} className="mt-4 flex flex-col gap-4">
        <div>
          <label htmlFor="email" className="font-medium">Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="campo mt-1" />
        </div>
        <div>
          <label htmlFor="password" className="font-medium">Contraseña</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="campo mt-1" />
        </div>
        {error && <p role="alert" className="rounded-xl bg-error-suave px-3 py-2 font-medium text-error">{error}. Revísalos o entra con una cuenta de ejemplo.</p>}
        <button type="submit" aria-disabled={ocupado || undefined} className="boton text-lg">{ocupado ? "Entrando…" : "Entrar"}</button>
      </form>
      <div className="mt-10">
        <SelectorEntrarComo />
      </div>
    </main>
  );
}
