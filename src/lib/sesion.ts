"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useHidratado, useStore } from "./store";
import { usuarioActual } from "./acceso";

/** Si ya hay sesión, lleva a la pantalla de inicio del rol. Devuelve true cuando se puede pintar la página. */
export function useRedirigirSiSesion(omitir?: { current: boolean }): boolean {
  const router = useRouter();
  const hidratado = useHidratado();
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const usuario = hidratado ? usuarioActual(data, usuarioId) : null;
  useEffect(() => {
    if (usuario && !omitir?.current) router.replace(usuario.rol === "admin" ? "/colegio" : "/inicio");
  }, [usuario, router, omitir]);
  return hidratado && !usuario;
}
