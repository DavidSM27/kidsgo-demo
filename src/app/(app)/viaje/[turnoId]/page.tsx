"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Flag, School } from "lucide-react";
import RutaDelDia from "@/components/trayecto/RutaDelDia";
import Gomet from "@/components/Gomet";
import CabeceraAtras from "@/components/CabeceraAtras";
import MapaRuta from "@/components/mapa/MapaRutaDinamico";
import { useData, useStore } from "@/lib/store";
import { horaLocal } from "@/lib/fechas";
import { listaNombres, viajeDelConductor } from "@/lib/viaje";
import { useOcupado } from "@/lib/useOcupado";
import { nombreGrupo } from "@/lib/grupo";

const hora = (iso: string) => horaLocal(new Date(iso));

export default function Viaje() {
  const { turnoId } = useParams<{ turnoId: string }>();
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const { marcarRecogido, marcarEntrega, marcarLlegada } = useStore.getState();
  const [ahora] = useState(() => new Date());
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [ocupado, ejecutar] = useOcupado();
  const viaje = viajeDelConductor(data, usuarioId, turnoId, ahora);
  // Solo los puntos reales (la "salida del colegio" ya es el colegio del mapa), con identidad estable mientras no cambien.
  const reales = viaje?.paradas.filter((p) => p.punto.id !== "salida-colegio").map((p) => p.punto) ?? [];
  const clave = JSON.stringify(reales.map((p) => [p.id, p.nombre, p.ubicacion]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const puntos = useMemo(() => reales, [clave]);
  const estadoRef = useRef<HTMLParagraphElement>(null);

  if (!viaje) {
    return (
      <>
        <title>Viaje · KidsGo</title>
        <h1 className="titulo">Este viaje no está disponible</h1>
        <p className="mt-2 text-tinta-suave">Solo puede abrirlo la familia que conduce, y el mismo día del viaje. Vuelve al inicio para ver tu turno de hoy.</p>
        <Link href="/inicio" className="boton-secundario mt-4"><ArrowLeft size={18} aria-hidden /> Volver al inicio</Link>
      </>
    );
  }

  const { turno, grupo, colegio, paradas, estado } = viaje;
  const ida = turno.tramo === "ida";
  const completado = turno.estado === "completado";
  const hanSalido = Object.keys(estado.recogidas).length > 0;
  const conFamilia = paradas.filter((p) => p.familiaId);
  const faltan = conFamilia.filter((p) => !estado.recogidas[p.familiaId!]).length;

  // Tras cada acción el botón pulsado suele desaparecer: el foco pasa al mensaje de estado, que además se anuncia.
  const resultado = (f: () => Promise<{ error?: string }>, ok: string) =>
    ejecutar(async () => {
      const r = await f();
      setError(r.error ?? "");
      setMensaje(r.error ? "" : ok);
      estadoRef.current?.focus();
    });
  const recoger = (familiaId: string, nombres: string, plural: boolean) => resultado(() => marcarRecogido(turno.id, familiaId), `${nombres}: ${plural ? "recogidos" : "recogido/a"}. Se ha avisado a su familia.`);
  // En la vuelta recoge a todos a la vez: la familia que se pasa no importa.
  const salir = () => resultado(() => marcarRecogido(turno.id, conFamilia[0]?.familiaId ?? ""), "Has salido del colegio. Se ha avisado a las familias.");
  const llegar = () => {
    if (ida && faltan > 0 && !window.confirm(`${faltan === 1 ? "Falta 1 familia" : `Faltan ${faltan} familias`} por recoger. ¿Llegar igualmente?`)) return;
    resultado(() => marcarLlegada(turno.id), "Han llegado al colegio. Se ha avisado al grupo.");
  };

  return (
    <>
      <title>Viaje · KidsGo</title>
      <CabeceraAtras href="/inicio" titulo={nombreGrupo(grupo)} subtitulo={`${ida ? "Ida al colegio" : "Vuelta a casa"} · ${viaje.hora}`} />

      <div className="mt-3">
        <MapaRuta puntos={puntos} colegio={colegio.ubicacion} colegioNombre={colegio.nombre} />
      </div>

      {completado && (
        <div className="mt-3 rounded-2xl border-2 border-linea bg-ok-suave p-4">
          <p className="flex items-center gap-2 text-lg font-bold text-ok"><CheckCircle2 size={22} aria-hidden /> Viaje completado</p>
          <p className="text-sm">Gracias por llevar a los niños. Las familias ya están avisadas.</p>
          <Link href="/inicio" className="boton mt-3 w-full">Volver al inicio</Link>
        </div>
      )}

      {ida && !completado && <div className="mt-3"><RutaDelDia turno={turno} compacto /></div>}

      <h2 className="subtitulo mt-4">{ida ? "Paradas, en orden" : "Salida y entregas"}</h2>
      <ol className="mt-3 flex flex-col">
        {paradas.map((p, i) => {
          const salida = !ida && !p.familiaId;
          const recogida = p.familiaId ? estado.recogidas[p.familiaId] : undefined;
          const entregada = p.familiaId ? estado.entregadas[p.familiaId] : undefined;
          const hecho = ida ? recogida : salida ? (hanSalido ? Object.values(estado.recogidas)[0] : undefined) : entregada;
          const nombres = listaNombres(p.hijosNombres);
          const accion = ida ? "Marcar recogido" : "Marcar entregado";
          const plural = p.hijosNombres.length > 1;
          const sinFamilia = !salida && !p.familiaId;
          const fam = data.familias.find((f) => f.id === p.familiaId);
          const ultima = !ida && i === paradas.length - 1;
          return (
            <li key={p.punto.id} className={`relative pb-4 pl-16 before:absolute before:left-7 before:w-0.5 before:-translate-x-1/2 before:bg-tinta/25 before:content-[''] before:bottom-0 ${i === 0 ? "before:top-7" : "before:top-0"} ${ultima ? "before:hidden" : ""}`}>
              <span className="absolute left-0 top-0">
                {fam ? (
                  <Gomet id={fam.id} nombre={fam.progenitor.nombre} size="lg" hecho={!!hecho} />
                ) : salida ? (
                  <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-tinta text-white"><School size={24} /></span>
                ) : (
                  <span aria-hidden className="flex size-14 items-center justify-center rounded-full border-2 border-dashed border-tinta-suave text-lg font-bold text-tinta-suave">{i + 1}</span>
                )}
              </span>
              <div className="min-h-14">
                <p className="font-semibold">{p.punto.nombre}</p>
                {nombres && <p className="text-sm text-tinta-suave">{nombres}</p>}
                <span className={`mt-1 inline-flex items-center gap-1 text-sm font-semibold ${hecho ? "text-ok" : "text-tinta-suave"}`}>
                  {hecho ? <CheckCircle2 size={16} aria-hidden /> : <Clock size={16} aria-hidden />}
                  {hecho ? `${salida ? "Salida" : ida ? "Recogido" : "Entregado"} a las ${hora(hecho)}` : sinFamilia ? "Punto de paso" : "Pendiente"}
                </span>
                {!hecho && !completado && p.familiaId && (ida || hanSalido) && (
                  <button
                    type="button"
                    className="boton mt-2 w-full aria-disabled:opacity-40"
                    aria-disabled={ocupado || undefined}
                    aria-label={`${accion}: ${nombres} en ${p.punto.nombre}`}
                    onClick={() => (ida ? recoger(p.familiaId!, nombres, plural) : resultado(() => marcarEntrega(turno.id, p.familiaId!), `${nombres}: ${plural ? "entregados" : "entregado/a"} en casa. Se ha avisado a su familia.`))}
                  >
                    {accion}
                  </button>
                )}
              </div>
            </li>
          );
        })}
        {ida && (
          <li className="relative pl-16">
            <span aria-hidden className="absolute left-0 top-0 flex size-14 items-center justify-center rounded-full bg-tinta text-white"><School size={24} /></span>
            <div className="min-h-14">
              <p className="font-semibold">{colegio.nombre}</p>
              <span className={`mt-1 inline-flex items-center gap-1 text-sm font-semibold ${estado.llegada ? "text-ok" : "text-tinta-suave"}`}>
                {estado.llegada ? <CheckCircle2 size={16} aria-hidden /> : <Clock size={16} aria-hidden />}
                {estado.llegada ? `Llegada a las ${hora(estado.llegada)}` : "Final del trayecto"}
              </span>
            </div>
          </li>
        )}
      </ol>

      {!completado && (
        <div className="mt-4">
          {ida ? (
            <button type="button" className="boton min-h-14 w-full text-lg" aria-disabled={ocupado || undefined} onClick={llegar}>
              <Flag size={20} aria-hidden /> Llegada al colegio
            </button>
          ) : (
            !hanSalido && (
              <button type="button" className="boton min-h-14 w-full text-lg" aria-disabled={ocupado || undefined} onClick={salir}>
                <School size={20} aria-hidden /> Salimos del colegio
              </button>
            )
          )}
        </div>
      )}
      <p ref={estadoRef} tabIndex={-1} role="status" className="mt-3 font-medium text-ok outline-none">{mensaje}</p>
      {error && <p role="alert" className="mt-1 font-medium text-error">{error}</p>}
    </>
  );
}
