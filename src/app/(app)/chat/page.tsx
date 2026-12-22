"use client";

import { useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import Gomet from "@/components/Gomet";
import AvisoEstado from "@/components/AvisoEstado";
import { familiaDeUsuario, usuarioActual } from "@/lib/acceso";
import { conversacionesVisibles, tiempoRelativo } from "@/lib/chat";

export default function Chat() {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const [ahora] = useState(() => new Date());
  const usuario = usuarioActual(data, usuarioId);
  const yo = familiaDeUsuario(data, usuario);
  if (!yo || yo.estado !== "validada") {
    return (
      <>
        <title>Chat · KidsGo</title>
        <h1 className="titulo">Chat</h1>
        {yo ? <AvisoEstado estado={yo.estado} contexto="chat" /> : <p className="mt-4 text-tinta-suave">Todavía no hay conversaciones que mostrar.</p>}
      </>
    );
  }

  const lista = conversacionesVisibles(data, usuarioId);
  return (
    <>
      <title>Chat · KidsGo</title>
      <h1 className="titulo">Chat</h1>
      {lista.length === 0 ? (
        <div className="tarjeta mt-4 p-4">
          <p className="subtitulo">Todavía no hay conversaciones</p>
          <p className="mt-1">Cuando te unas a un trayecto o escribas a otra familia, aparecerán aquí.</p>
          <Link href="/familias" className="boton mt-3 w-full">Buscar familias cerca</Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {lista.map((c) => (
              <li key={c.id}>
                <Link href={`/chat/${encodeURIComponent(c.id)}`} className="tarjeta flex min-h-16 items-center gap-3 p-3 hover:bg-accion-suave">
                  {c.tipo === "grupo" ? (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tinta text-white">
                      <Users size={20} aria-hidden />
                      <span className="sr-only">Grupo</span>
                    </span>
                  ) : (
                    <Gomet id={c.otraFamiliaId ?? c.id} nombre={c.titulo} size="md" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{c.titulo}</span>
                      {c.ultimoMensaje && <span className="shrink-0 text-xs text-tinta-suave">{tiempoRelativo(c.ultimoMensaje.fecha, ahora)}</span>}
                    </span>
                    <span className="block truncate text-sm text-tinta-suave">
                      {c.ultimoMensaje ? `${c.ultimoMensaje.autorNombre}: ${c.ultimoMensaje.texto}` : "Todavía no hay mensajes"}
                    </span>
                  </span>
                </Link>
              </li>
          ))}
        </ul>
      )}
    </>
  );
}
