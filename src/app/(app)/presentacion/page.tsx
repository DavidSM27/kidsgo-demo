"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pause, Play, RotateCcw, School, Square } from "lucide-react";
import Gomet from "@/components/Gomet";
import IconoAviso from "@/components/IconoAviso";
import MapaRuta from "@/components/mapa/MapaRutaDinamico";
import { limpiarSimulacionAlSalir, useData, useStore } from "@/lib/store";
import { gruposVisibles, miFamilia, usuarioActual } from "@/lib/acceso";
import { horaLocal } from "@/lib/fechas";
import { distanciaKm } from "@/lib/geo";
import type { LatLng, PuntoRecogida } from "@/lib/types";
import { avisosVisibles, progresoViaje, viajeSimulado } from "@/lib/viaje";
import { nombreGrupo } from "@/lib/grupo";


const DURACION_MS = 30_000;
/** Con movimiento reducido, el coche salta de parada en parada con esta pausa. */
const SALTO_MS = 4_000;

type Fase = "inicio" | "corriendo" | "pausado" | "terminado";
/** Lo que necesita la animación; se fija al empezar para que no se reinicie con cada aviso nuevo. */
interface Simulacion {
  turnoId: string;
  grupoId: string;
  puntos: PuntoRecogida[]; // los de la ruta, con identidad estable para el mapa
  ruta: LatLng[]; // paradas en orden y, al final, el colegio
  familias: (string | undefined)[]; // familia que sube en cada parada
}

function posicion(ruta: LatLng[], acumulada: number[], d: number): LatLng {
  let i = 0;
  while (i < ruta.length - 2 && d > acumulada[i + 1]) i++;
  const tramo = acumulada[i + 1] - acumulada[i];
  const f = tramo > 0 ? Math.min(1, Math.max(0, (d - acumulada[i]) / tramo)) : 1;
  return { lat: ruta[i].lat + (ruta[i + 1].lat - ruta[i].lat) * f, lng: ruta[i].lng + (ruta[i + 1].lng - ruta[i].lng) * f };
}

export default function Presentacion() {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const grupos = miFamilia(data, usuarioId) ? gruposVisibles(data, usuarioId) : [];
  const [elegido, setElegido] = useState("");
  const grupoId = grupos.some((g) => g.id === elegido) ? elegido : (grupos[0]?.id ?? "");
  const [fase, setFase] = useState<Fase>("inicio");
  const [sim, setSim] = useState<Simulacion | null>(null);
  const [coche, setCoche] = useState<LatLng | undefined>();
  const [error, setError] = useState("");
  const [preparando, setPreparando] = useState(false);
  const ocupadoRef = useRef(false); // preparando o deteniendo: una operación de simulación a la vez
  const montado = useRef(false);
  const transcurrido = useRef(0); // ms de simulación (no avanza en pausa)
  const siguiente = useRef(0); // próxima parada por alcanzar (solo avanza cuando el servidor confirma el paso)
  const pasoEnCurso = useRef(false); // un paso a la vez, en orden
  const faseRef = useRef<Fase>("inicio");
  const simRef = useRef<Simulacion | null>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const repetirRef = useRef<HTMLButtonElement>(null);
  const volverAlTitulo = useRef(false);

  useEffect(() => {
    faseRef.current = fase;
    simRef.current = sim;
  });

  // Al salir de la página, una simulación a medias se borra; una terminada se queda en el historial.
  // Al cerrar o recargar la pestaña no hay desmontaje fiable: `pagehide` pide el borrado con `keepalive`.
  useEffect(() => {
    montado.current = true;
    const alOcultar = () => {
      if (simRef.current && faseRef.current !== "terminado") limpiarSimulacionAlSalir(simRef.current.grupoId);
    };
    window.addEventListener("pagehide", alOcultar);
    return () => {
      montado.current = false;
      window.removeEventListener("pagehide", alOcultar);
      if (simRef.current && faseRef.current !== "terminado") void useStore.getState().limpiarSimulacion(simRef.current.grupoId);
    };
  }, []);

  // Foco: al terminar, en "Repetir"; al detener, en el encabezado (los botones que tenía han desaparecido).
  useEffect(() => {
    if (fase === "terminado") repetirRef.current?.focus();
    else if (fase === "inicio" && volverAlTitulo.current) {
      volverAlTitulo.current = false;
      tituloRef.current?.focus();
    }
  }, [fase]);

  useEffect(() => {
    if (fase !== "corriendo" || !sim) return;
    const { ruta, familias, turnoId } = sim;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const acumulada = ruta.reduce<number[]>((a, p, i) => [...a, i === 0 ? 0 : a[i - 1] + distanciaKm(ruta[i - 1], p)], []);
    const total = acumulada[acumulada.length - 1] || 1;
    let ultimo = performance.now();
    let id = 0;
    // Cada paso es una petición. Si falla, se pausa y al reanudar se reintenta el mismo paso.
    const enviarPaso = async (i: number) => {
      pasoEnCurso.current = true;
      const { pasoSimulacion } = useStore.getState();
      const familiaId = familias[i];
      const r = i === ruta.length - 1 ? await pasoSimulacion(turnoId, { tipo: "llegada" }) : familiaId ? await pasoSimulacion(turnoId, { tipo: "recogida", familiaId }) : {};
      pasoEnCurso.current = false;
      if (simRef.current?.turnoId !== turnoId) return; // la simulación cambió mientras tanto
      if (r.error) {
        setError(r.error);
        setFase("pausado");
      } else siguiente.current = i + 1;
    };
    const frame = (ahora: number) => {
      transcurrido.current += ahora - ultimo;
      ultimo = ahora;
      const k = Math.min(Math.floor(transcurrido.current / SALTO_MS), ruta.length - 1);
      const d = reducido ? acumulada[k] : Math.min(transcurrido.current / DURACION_MS, 1) * total; // velocidad constante: tiempo proporcional a la distancia
      setCoche(reducido ? ruta[k] : posicion(ruta, acumulada, d));
      if (!pasoEnCurso.current && siguiente.current < ruta.length && d >= acumulada[siguiente.current]) void enviarPaso(siguiente.current);
      if (siguiente.current >= ruta.length) setFase("terminado");
      else id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [fase, sim]);

  const empezar = async () => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    setPreparando(true);
    const { prepararSimulacion, limpiarSimulacion } = useStore.getState();
    // `prepararSimulacion` ya borra la simulación anterior del grupo: no hace falta (ni conviene) limpiar antes.
    const r = await prepararSimulacion(grupoId);
    const { vista: d, usuarioId: u } = useStore.getState();
    const viaje = r.turnoId && d ? viajeSimulado(d, u, r.turnoId) : null;
    ocupadoRef.current = false;
    if (!montado.current) {
      // Se salió de la página mientras se preparaba: la simulación recién creada no debe quedarse.
      if (r.turnoId) void limpiarSimulacion(grupoId);
      return;
    }
    setPreparando(false);
    if (!r.turnoId || !viaje) {
      if (r.turnoId) void limpiarSimulacion(grupoId); // se creó el turno pero no se puede mostrar: no se deja a medias
      setError(r.error ?? "No se ha podido preparar la simulación.");
      return;
    }
    const ruta = [...viaje.paradas.map((p) => p.punto.ubicacion), viaje.colegio.ubicacion];
    transcurrido.current = 0;
    siguiente.current = 0;
    setError("");
    setSim({ turnoId: r.turnoId, grupoId, puntos: viaje.paradas.map((p) => p.punto), ruta, familias: viaje.paradas.map((p) => p.familiaId) });
    setCoche(ruta[0]);
    setFase("corriendo");
  };
  const detener = () => {
    if (sim && !ocupadoRef.current) {
      // Mientras se borra no se puede empezar otra: si no, el borrado podría llevarse la simulación nueva.
      ocupadoRef.current = true;
      setPreparando(true);
      void useStore.getState().limpiarSimulacion(sim.grupoId).then((r) => {
        ocupadoRef.current = false;
        if (!montado.current) return;
        setPreparando(false);
        if (r.error) setError(r.error);
      });
    }
    setSim(null);
    setCoche(undefined);
    volverAlTitulo.current = true;
    setFase("inicio");
  };

  const viaje = sim ? viajeSimulado(data, usuarioId, sim.turnoId) : null;
  const avisos = sim ? avisosVisibles(data, usuarioId).filter((a) => a.turnoId === sim.turnoId).reverse() : [];

  if (usuarioActual(data, usuarioId)?.rol === "admin") {
    return (
      <>
        <title>Modo presentación · KidsGo</title>
        <h1 className="titulo">Modo presentación</h1>
        <p className="mt-2 text-tinta-suave">No disponible para la administración del colegio.</p>
      </>
    );
  }
  if (grupos.length === 0) {
    return (
      <>
        <title>Modo presentación · KidsGo</title>
        <h1 className="titulo">Modo presentación</h1>
        <p className="mt-2 text-tinta-suave">Para simular un viaje necesitas estar en un grupo de trayecto. Busca familias cerca y propón uno.</p>
        <Link href="/familias" className="boton mt-4">Buscar familias cerca</Link>
      </>
    );
  }

  return (
    <>
      <title>Modo presentación · KidsGo</title>
      <h1 ref={tituloRef} tabIndex={-1} className="titulo outline-none">Modo presentación</h1>
      {fase === "inicio" || !viaje ? (
        <>
          <p className="mt-2">Simula un viaje completo en unos 30 segundos: un coche recorre la ruta, recoge a cada familia y llega al colegio mientras saltan los avisos.</p>
          <p className="mt-2 text-sm text-tinta-suave">Es solo una demostración: no cuenta en los viajes del grupo ni se puede valorar, y funciona cualquier día.</p>
          {grupos.length > 1 && (
            <label className="mt-4 block font-semibold">
              Trayecto
              <select value={grupoId} onChange={(e) => setElegido(e.target.value)} className="campo mt-1 font-normal">
                {grupos.map((g) => (
                  <option key={g.id} value={g.id}>{nombreGrupo(g)}</option>
                ))}
              </select>
            </label>
          )}
          {grupos.length === 1 && <p className="mt-4 font-semibold">Trayecto: <span className="font-normal">{nombreGrupo(grupos[0])}</span></p>}
          <button type="button" className="boton mt-4 min-h-14 w-full text-lg" aria-disabled={preparando || undefined} onClick={() => void empezar()}>
            <Play size={20} aria-hidden /> {preparando ? "Preparando…" : "Empezar simulación"}
          </button>
          {error && <p role="alert" className="mt-2 font-medium text-error">{error}</p>}
        </>
      ) : (
        <>
          <p className="text-tinta-suave">{nombreGrupo(viaje.grupo)} · ida al colegio</p>
          <div className="mt-3">
            <MapaRuta puntos={sim!.puntos} colegio={viaje.colegio.ubicacion} colegioNombre={viaje.colegio.nombre} coche={coche} />
          </div>
          {error && <p role="alert" className="mt-2 font-medium text-error">{error}</p>}
          <p role="status" className="mt-2 font-semibold text-accion-oscuro">
            {fase === "corriendo" ? "Simulación en marcha" : fase === "pausado" ? "Simulación en pausa" : "Simulación terminada: han llegado al colegio"}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {fase === "terminado" ? (
              <>
                <button ref={repetirRef} type="button" className="boton" aria-disabled={preparando || undefined} onClick={() => void empezar()}><RotateCcw size={18} aria-hidden /> Repetir</button>
                <Link href="/avisos" className="boton-secundario">Ver historial</Link>
              </>
            ) : (
              <>
                <button type="button" className="boton" onClick={() => { setError(""); setFase(fase === "corriendo" ? "pausado" : "corriendo"); }}>
                  {fase === "corriendo" ? <><Pause size={18} aria-hidden /> Pausar</> : <><Play size={18} aria-hidden /> Reanudar</>}
                </button>
                <button type="button" className="boton-secundario" onClick={detener}><Square size={18} aria-hidden /> Detener</button>
                <button type="button" className="boton-secundario col-span-2" aria-disabled={preparando || undefined} onClick={() => void empezar()}><RotateCcw size={18} aria-hidden /> Repetir</button>
              </>
            )}
          </div>

          <section aria-labelledby="linea-ruta" className="mt-4">
            <h2 id="linea-ruta" className="subtitulo">La ruta, parada a parada</h2>
            <ol className="mt-3 flex flex-col">
              {viaje.paradas.map((p) => {
                const fam = data.familias.find((f) => f.id === p.familiaId);
                const hecho = !!(p.familiaId && viaje.estado.recogidas[p.familiaId]);
                return (
                  <li key={p.punto.id} className="relative min-h-14 pb-3 pl-14 before:absolute before:left-5 before:top-0 before:bottom-0 before:w-0.5 before:-translate-x-1/2 before:bg-tinta/25 before:content-['']">
                    <span className="absolute left-0 top-0">
                      {fam ? <Gomet id={fam.id} nombre={fam.progenitor.nombre} size="md" hecho={hecho} /> : <span aria-hidden className="block size-10 rounded-full border-2 border-dashed border-tinta-suave" />}
                    </span>
                    <p className="font-semibold">{p.punto.nombre}</p>
                    <p className="text-sm text-tinta-suave">{hecho ? "Recogido" : "Pendiente"}</p>
                  </li>
                );
              })}
              <li className="relative pl-14">
                <span aria-hidden className="absolute left-0 top-0 flex size-10 items-center justify-center rounded-full bg-tinta text-white"><School size={20} /></span>
                <p className="font-semibold">{viaje.colegio.nombre}</p>
                <p className="text-sm text-tinta-suave">{viaje.estado.llegada ? "Han llegado" : "Final del trayecto"}</p>
              </li>
            </ol>
          </section>

          <section aria-labelledby="ve-familia" className="tarjeta mt-4 p-4">
            <h2 id="ve-familia" className="subtitulo">Lo que ve la familia</h2>
            <p className="mt-2 flex items-center gap-2 rounded-xl bg-accion-suave px-3 py-2 font-semibold text-accion-oscuro">{progresoViaje(viaje)}</p>
            {avisos.length === 0 ? (
              <p className="mt-2 text-sm text-tinta-suave">Aquí irán saliendo los avisos.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {avisos.map((a) => (
                  <li key={a.id} className="flex items-start gap-3">
                    <span className="mt-0.5 text-accion-oscuro"><IconoAviso tipo={a.tipo} /></span>
                    <p className="min-w-0 flex-1 font-medium">{a.texto}</p>
                    <time dateTime={a.fecha} className="shrink-0 text-sm font-semibold text-tinta-suave">{horaLocal(new Date(a.fecha))}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {fase === "terminado" && <p className="mt-2 text-sm text-tinta-suave">Los avisos quedan en el historial de hoy, marcados como simulación.</p>}
        </>
      )}
    </>
  );
}
