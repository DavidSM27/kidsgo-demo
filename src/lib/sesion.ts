"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { hayToken, useData, useStore } from "./store";
import { usuarioActual } from "./acceso";

/**
 * Si ya hay sesión, lleva a la pantalla de inicio del rol. Devuelve true cuando se puede pintar la página.
 * Sin token guardado se pinta ya, aunque el servidor no responda (bienvenida, entrar y registro no se quedan en blanco).
 */
export function useRedirigirSiSesion(omitir?: { current: boolean }): boolean {
  const router = useRouter();
  const cargado = useStore((s) => s.cargado);
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const usuario = cargado ? usuarioActual(data, usuarioId) : null;
  // Se lee tras montar: en el servidor no hay sessionStorage (así no hay desajuste de hidratación).
  const [sinToken, setSinToken] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSinToken(!hayToken());
  }, []);
  useEffect(() => {
    if (usuario && !omitir?.current) router.replace(usuario.rol === "admin" ? "/colegio" : "/inicio");
  }, [usuario, router, omitir]);
  return cargado ? !usuario : sinToken;
}
