"use client";

import { useState } from "react";
import Link from "next/link";
import { User, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import AvisoEstado from "@/components/AvisoEstado";
import { familiaDeUsuario, usuarioActual } from "@/lib/acceso";
import { conversacionesVisibles, tiempoRelativo } from "@/lib/chat";

export default function Chat() {
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const [ahora] = useState(() => new Date());
  const usuario = usuarioActual(data, usuarioId);
  const yo = familiaDeUsuario(data, usuario);
  if (!yo || yo.estado !== "validada") {
    return (
      <>
        <title>Chat · KidsGo</title>
        <h1 className="text-2xl font-bold">Chat</h1>
        {yo ? <AvisoEstado estado={yo.estado} contexto="chat" /> : <p className="mt-4 text-tinta-suave">Todavía no hay conversaciones que mostrar.</p>}
      </>
    );
  }

  const lista = conversacionesVisibles(data, usuarioId);
  return (
    <>
      <title>Chat · KidsGo</title>
      <h1 className="text-2xl font-bold">Chat</h1>
      {lista.length === 0 ? (
        <p className="mt-4 text-tinta-suave">Aún no tienes conversaciones. Cuando te unas a un trayecto o escribas a otra familia, aparecerán aquí.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {lista.map((c) => {
            const Icono = c.tipo === "grupo" ? Users : User;
            return (
              <li key={c.id}>
                <Link href={`/chat/${encodeURIComponent(c.id)}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white p-3 shadow-sm hover:bg-marca-suave">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-marca-suave text-marca-oscuro">
                    <Icono size={22} aria-hidden />
                    <span className="sr-only">{c.tipo === "grupo" ? "Grupo" : "Familia"}</span>
                  </span>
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
            );
          })}
        </ul>
      )}
    </>
  );
}
