"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import CabeceraAtras from "@/components/CabeceraAtras";
import { useData, useStore } from "@/lib/store";
import { cabeceraConversacion, etiquetaDia, MAX_MENSAJE, mensajesDe } from "@/lib/chat";
import { fechaLocal, horaLocal } from "@/lib/fechas";
import { useOcupado } from "@/lib/useOcupado";

// shortcut: /chat/%ZZ da 500 porque Next falla al decodificar el parámetro antes de llegar aquí; no se arregla sin middleware; añadir middleware si se publica.
const decodificar = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export default function Conversacion() {
  const params = useParams<{ id: string }>();
  const id = decodificar(params.id);
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const escribiendo = useStore((s) => s.escribiendo[id]);
  const enviar = useStore((s) => s.enviarMensaje);
  const [ahora] = useState(() => new Date());
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [enviando, ejecutar] = useOcupado();
  const logRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLTextAreaElement>(null);

  const cabecera = cabeceraConversacion(data, usuarioId, id);
  const mensajes = mensajesDe(data, usuarioId, id);
  const visible = !!cabecera;

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [mensajes.length, escribiendo, visible]);

  if (!cabecera) {
    return (
      <div className="px-5 py-6">
        <title>Chat · KidsGo</title>
        <h1 className="text-2xl font-bold">No tienes acceso a esta conversación</h1>
        <Link href="/chat" className="boton-secundario mt-4">
          <ArrowLeft size={18} aria-hidden /> Volver al chat
        </Link>
      </div>
    );
  }

  const enviarTexto = () =>
    ejecutar(async () => {
      const enviado = texto;
      const r = await enviar(id, enviado);
      setError(r.error ?? "");
      if (!r.error) setTexto((t) => (t === enviado ? "" : t)); // no borra lo que se haya escrito mientras se enviaba
      campoRef.current?.focus();
    });
  const vacio = texto.trim() === "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <title>{`${cabecera.titulo} · KidsGo`}</title>
      <CabeceraAtras
        href="/chat"
        titulo={cabecera.titulo}
        subtitulo={cabecera.tipo === "grupo" ? `${cabecera.numFamilias} ${cabecera.numFamilias === 1 ? "familia" : "familias"}` : undefined}
        className="shrink-0 border-b border-black/10 bg-white px-3 py-2"
        accion={
          cabecera.grupoId && (
            <Link href={`/trayectos/${cabecera.grupoId}`} className="flex min-h-11 shrink-0 items-center rounded-xl px-3 text-sm font-semibold text-marca-oscuro hover:bg-marca-suave">
              Ver trayecto
            </Link>
          )
        }
      />

      <div ref={logRef} role="log" tabIndex={0} aria-live="polite" aria-label="Mensajes" className="min-h-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {mensajes.length === 0 && <p className="py-8 text-center text-tinta-suave">Escribe el primer mensaje a {cabecera.titulo}</p>}
        {mensajes.map((m, i) => {
          const dia = fechaLocal(new Date(m.fecha));
          const nuevoDia = i === 0 || dia !== fechaLocal(new Date(mensajes[i - 1].fecha));
          return (
            <div key={m.id}>
              {nuevoDia && <p className="my-2 text-center text-xs font-semibold text-tinta-suave">{etiquetaDia(m.fecha, ahora)}</p>}
              <div className={`flex ${m.esMio ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-3 py-2 ${m.esMio ? "rounded-br-md bg-marca text-white" : "rounded-bl-md bg-white shadow-sm"}`}>
                  {!m.esMio && cabecera.tipo === "grupo" && <p className="text-xs font-semibold text-marca-oscuro">{m.autorNombre}</p>}
                  <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                  {m.simulado && <p className={`mt-0.5 text-xs font-semibold ${m.esMio ? "text-white" : "text-marca-oscuro"}`}>Respuesta automática</p>}
                  <p className={`mt-0.5 text-right text-xs ${m.esMio ? "text-white" : "text-tinta-suave"}`}>{horaLocal(new Date(m.fecha))}</p>
                </div>
              </div>
            </div>
          );
        })}
        {escribiendo && <p className="text-sm italic text-tinta-suave">{escribiendo} está escribiendo…</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!vacio) enviarTexto();
        }}
        className="shrink-0 border-t border-black/10 bg-white px-3 py-2"
      >
        {error && (
          <p role="alert" className="mb-1 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor="mensaje" className="sr-only">
            Escribe un mensaje
          </label>
          <textarea
            id="mensaje"
            ref={campoRef}
            rows={1}
            maxLength={MAX_MENSAJE}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!vacio) enviarTexto();
              }
            }}
            placeholder="Escribe un mensaje"
            className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none rounded-2xl border-2 border-black/15 px-3 py-2 focus:border-marca focus:outline-none"
          />
          <button type="submit" disabled={vacio} aria-disabled={enviando || undefined} aria-label="Enviar mensaje" className="boton size-11 shrink-0 px-0">
            <Send size={20} aria-hidden />
          </button>
        </div>
        {texto.length >= MAX_MENSAJE - 50 && (
          <p className="mt-1 text-right text-xs text-tinta-suave">
            {texto.length}/{MAX_MENSAJE}
          </p>
        )}
      </form>
    </div>
  );
}
