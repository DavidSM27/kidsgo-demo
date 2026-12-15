"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Presentation } from "lucide-react";
import AvisoEstado from "@/components/AvisoEstado";
import IconoAviso from "@/components/IconoAviso";
import DialogoValorar, { etiquetaViaje, type ViajeAValorar } from "@/components/trayecto/DialogoValorar";
import { useStore } from "@/lib/store";
import { familiaDeUsuario, gruposVisibles, miFamilia, solicitudesPendientes, usuarioActual } from "@/lib/acceso";
import { fechaLocal, horaLocal } from "@/lib/fechas";
import { avisosPorDia, turnosDeHoyComoConductor } from "@/lib/viaje";
import { totalVerificacionesPendientes, viajesPorValorar } from "@/lib/confianza";

const MAX_VISIBLES = 3;

export default function Inicio() {
  const data = useStore((s) => s.data);
  const usuario = usuarioActual(data, useStore((s) => s.usuarioId));
  const familia = familiaDeUsuario(data, usuario);
  const colegio = data.colegios.find((c) => c.id === usuario?.colegioId);
  const usuarioId = useStore((s) => s.usuarioId);
  const refrescarEstados = useStore((s) => s.refrescarEstados);
  const valorar = useStore((s) => s.valorar);
  const [ahora] = useState(() => new Date());
  const [verTodos, setVerTodos] = useState(false);
  const [valorando, setValorando] = useState<ViajeAValorar | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const porValorar = viajesPorValorar(data, usuarioId, ahora);
  const viajesHoy = turnosDeHoyComoConductor(data, usuarioId, ahora);
  const avisosHoy = avisosPorDia(data, usuarioId, fechaLocal(ahora));
  const enGrupo = !!miFamilia(data, usuarioId) && gruposVisibles(data, usuarioId).length > 0;
  const visibles = verTodos ? porValorar : porValorar.slice(0, MAX_VISIBLES);

  useEffect(() => {
    refrescarEstados(); // da por hechos los viajes cuya franja ya pasó
  }, [refrescarEstados]);

  const esAdmin = usuario?.rol === "admin";
  const nSolicitudes = solicitudesPendientes(data, usuarioId).length;
  const nDocumentos = totalVerificacionesPendientes(data, usuarioId);

  return (
    <>
      <title>Inicio · KidsGo</title>
      <h1 tabIndex={-1} className="text-2xl font-bold">Hola, {esAdmin && colegio ? colegio.nombre : usuario?.nombre.split(" ")[0]}</h1>
      {colegio && <p className="mt-1 text-tinta-suave">{esAdmin ? colegio.direccion : `${colegio.nombre} · ${colegio.direccion}`}</p>}
      {esAdmin && (
        <section aria-labelledby="resumen-colegio" className="mt-5 rounded-2xl bg-white p-4 shadow-sm">
          <h2 id="resumen-colegio" className="text-lg font-bold">Pendiente en el colegio</h2>
          <p className="mt-1 font-medium">
            {nSolicitudes} {nSolicitudes === 1 ? "solicitud pendiente" : "solicitudes pendientes"} · {nDocumentos} {nDocumentos === 1 ? "documento" : "documentos"} en revisión
          </p>
          <Link href="/colegio" className="boton mt-3 w-full">Ir al panel del colegio</Link>
        </section>
      )}
      {familia && familia.estado !== "validada" && <AvisoEstado estado={familia.estado} contexto="inicio" className="mt-5" />}
      {viajesHoy.length > 0 && (
        <section aria-labelledby="viaje-hoy" className="mt-6">
          <h2 id="viaje-hoy" className="text-lg font-bold">Tu viaje de hoy</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {viajesHoy.map(({ turno, grupo, hora }) => (
              <li key={turno.id} className="rounded-2xl bg-white p-3 shadow-sm">
                <p className="font-semibold">{grupo.nombre}</p>
                <p className="text-sm text-tinta-suave">{turno.tramo === "ida" ? "Ida al colegio" : "Vuelta a casa"} · {hora}</p>
                <Link href={`/viaje/${turno.id}`} className="boton mt-2 w-full">
                  {turno.estado === "en_curso" ? "Continuar viaje" : "Empezar viaje"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {enGrupo && (
        <section aria-labelledby="avisos-hoy" className="mt-6">
          <h2 id="avisos-hoy" className="text-lg font-bold">Avisos de hoy</h2>
          {avisosHoy.length === 0 ? (
            <p className="mt-2 text-tinta-suave">Todavía no hay avisos hoy.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {avisosHoy.slice(0, 3).map((a) => (
                <li key={a.id} className="flex items-start gap-3 rounded-2xl bg-white p-3 shadow-sm">
                  <span className="mt-0.5 text-marca-oscuro"><IconoAviso tipo={a.tipo} /></span>
                  <p className="min-w-0 text-sm">
                    <span className="block font-semibold">{a.texto}</span>
                    <span className="block text-tinta-suave">{horaLocal(new Date(a.fecha))} · {a.grupoNombre}{a.simulado ? " (simulación)" : ""}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/avisos" className="boton-secundario mt-2 w-full">Ver historial</Link>
        </section>
      )}
      {enGrupo && (
        <section aria-labelledby="modo-presentacion" className="mt-6 rounded-2xl border-2 border-dashed border-marca/50 bg-white p-4">
          <h2 id="modo-presentacion" className="flex items-center gap-2 text-lg font-bold"><Presentation size={20} aria-hidden /> Modo presentación</h2>
          <p className="mt-1 text-sm text-tinta-suave">Simula un viaje completo en 30 segundos</p>
          <Link href="/presentacion" className="boton mt-3 w-full">Abrir modo presentación</Link>
        </section>
      )}
      {porValorar.length > 0 && (
        <section aria-labelledby="por-valorar" className="mt-6">
          <h2 id="por-valorar" ref={titulo} tabIndex={-1} className="text-lg font-bold">Valora tus últimos viajes</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {visibles.map((v) => (
              <li key={v.turnoId} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3 shadow-sm">
                <p className="min-w-0 text-sm">
                  <span className="block font-semibold first-letter:uppercase">{etiquetaViaje(v.fecha, v.tramo)}</span>
                  <span className="block text-tinta-suave">{v.grupo.nombre} · con {v.conductor}</span>
                </p>
                <button
                  type="button"
                  className="boton-secundario shrink-0"
                  aria-label={`Valorar el viaje de ${etiquetaViaje(v.fecha, v.tramo)} con ${v.conductor}`}
                  onClick={() => setValorando({ turnoId: v.turnoId, conductor: v.conductor, fecha: v.fecha, tramo: v.tramo })}
                >
                  Valorar
                </button>
              </li>
            ))}
          </ul>
          {porValorar.length > MAX_VISIBLES && (
            <button type="button" onClick={() => setVerTodos(!verTodos)} aria-expanded={verTodos} className="boton-secundario mt-2 w-full">
              {verTodos ? "Ver menos" : `Ver más (${porValorar.length - MAX_VISIBLES})`}
            </button>
          )}
        </section>
      )}
      <DialogoValorar
        viaje={valorando}
        onEnviar={(turnoId, estrellas, comentario) => valorar(turnoId, estrellas, comentario).error}
        onCerrar={(sigue) => {
          setValorando(null);
          // El botón que abrió el diálogo ya no existe (el viaje está valorado): el foco pasa al título de la sección o, si ya no hay, al de la página.
          if (!sigue) (titulo.current ?? document.querySelector<HTMLElement>("main h1"))?.focus();
        }}
      />
    </>
  );
}
