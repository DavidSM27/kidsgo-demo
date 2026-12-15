"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Crosshair, MapPin, Trash2 } from "lucide-react";
import MapaRuta from "@/components/mapa/MapaRutaDinamico";
import { useStore } from "@/lib/store";
import { distanciaKm } from "@/lib/geo";
import { useOcupado } from "@/lib/useOcupado";
import { formatoKm } from "@/components/FamiliaCard";
import type { Grupo, LatLng } from "@/lib/types";

export default function RutaGrupo({ grupo, colegio }: { grupo: Grupo; colegio: { ubicacion: LatLng; nombre: string } }) {
  const { anadirPunto, moverPunto, renombrarPunto, eliminarPunto, reordenarPunto } = useStore.getState();
  const [anadiendo, setAnadiendo] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, ejecutar] = useOcupado();
  const [nuevo, setNuevo] = useState<{ ubicacion: LatLng; nombre: string } | null>(null); // punto por nombrar
  const campoNuevo = useRef<HTMLInputElement>(null);
  const [errorNombre, setErrorNombre] = useState<string | null>(null); // id del punto con el nombre vacío
  const centroRef = useRef<(() => LatLng) | null>(null);
  // Id del elemento al que mover el foco tras el siguiente cambio.
  const foco = useRef<string | null>(null);
  const puntos = grupo.puntos;

  useEffect(() => {
    if (foco.current) document.getElementById(foco.current)?.focus();
    foco.current = null;
  });

  const mostrar = async (p: Promise<{ error?: string }>) => setError((await p).error ?? "");
  /** Para los botones: una sola petición a la vez. */
  const correr = (f: () => Promise<{ error?: string }>) => ejecutar(() => mostrar(f()));
  const anadir = (ub: LatLng) => {
    setNuevo({ ubicacion: ub, nombre: `Punto ${puntos.length + 1}` });
    setAnadiendo(false);
    setTimeout(() => campoNuevo.current?.select(), 0);
  };
  const guardarNuevo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevo) return;
    await correr(() => anadirPunto(grupo.id, { nombre: nuevo.nombre.trim() || `Punto ${puntos.length + 1}`, ubicacion: nuevo.ubicacion }));
    setNuevo(null);
    document.getElementById("ruta-anadir")?.focus();
  };
  const cancelarNuevo = () => {
    setNuevo(null);
    document.getElementById("ruta-anadir")?.focus();
  };
  const alCentro = () => centroRef.current?.();
  const mover = (id: string, i: number, sentido: "arriba" | "abajo") => {
    // Si el botón pulsado se desactiva al llegar al extremo, el foco pasa al otro.
    if (sentido === "arriba" && i - 1 === 0) foco.current = `ruta-bajar-${id}`;
    if (sentido === "abajo" && i + 1 === puntos.length - 1) foco.current = `ruta-subir-${id}`;
    void correr(() => reordenarPunto(grupo.id, id, sentido));
  };
  const eliminar = (id: string, nombre: string, i: number) => {
    if (!window.confirm(`¿Eliminar el punto "${nombre}"?`)) return;
    const vecino = puntos[i + 1] ?? puntos[i - 1];
    foco.current = vecino ? `ruta-nombre-${vecino.id}` : "ruta-anadir";
    void correr(() => eliminarPunto(grupo.id, id));
  };

  const trayecto = [...puntos.map((p) => p.ubicacion), colegio.ubicacion];
  const km = trayecto.slice(1).reduce((t, p, i) => t + distanciaKm(trayecto[i], p), 0);

  return (
    <div>
      <MapaRuta puntos={puntos} colegio={colegio.ubicacion} colegioNombre={colegio.nombre} anadiendo={anadiendo} onAnadir={anadir} onMover={(id, ub) => void mostrar(moverPunto(grupo.id, id, ub))} centroRef={centroRef} />
      <p className="mt-2 text-sm text-tinta-suave">La línea une los puntos en orden; no es el recorrido exacto por calles.</p>
      <p className="mt-1 font-semibold">Distancia aproximada: {formatoKm(km)}</p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button id="ruta-anadir" type="button" aria-pressed={anadiendo} onClick={() => setAnadiendo((a) => !a)} className={`boton-secundario ${anadiendo ? "bg-marca! text-white!" : ""}`}>
          <MapPin size={18} aria-hidden /> Añadir punto
        </button>
        <button type="button" onClick={() => { const c = alCentro(); if (c) anadir(c); }} className="boton-secundario">
          <Crosshair size={18} aria-hidden /> Añadir en el centro
        </button>
      </div>
      <p role="status" className={anadiendo ? "mt-2 rounded-xl bg-acento/30 p-3 text-sm font-medium" : "sr-only"}>{anadiendo ? "Toca el mapa donde quieras el nuevo punto." : ""}</p>
      {nuevo && (
        <form onSubmit={guardarNuevo} className="mt-2 rounded-2xl bg-white p-3 shadow-sm">
          <label htmlFor="ruta-nombre-nuevo" className="font-semibold">Nombre del punto de recogida</label>
          <input
            id="ruta-nombre-nuevo"
            ref={campoNuevo}
            autoFocus
            value={nuevo.nombre}
            maxLength={40}
            onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
            onKeyDown={(e) => e.key === "Escape" && cancelarNuevo()}
            className="mt-1 min-h-11 w-full rounded-xl border-2 border-black/20 px-3"
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="submit" aria-disabled={ocupado || undefined} className="boton">Guardar</button>
            <button type="button" onClick={cancelarNuevo} className="boton-secundario">Cancelar</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-2 font-medium text-red-800">{error}</p>}

      <h2 className="mt-5 font-semibold">Puntos de recogida, en orden</h2>
      <p className="text-sm text-tinta-suave">Arrastra los marcadores del mapa para moverlos, o usa estos botones. La ruta termina en {colegio.nombre}.</p>
      {puntos.length === 0 ? (
        <p className="mt-2 text-tinta-suave">Aún no hay puntos de recogida.</p>
      ) : (
        <ol className="mt-2 flex flex-col gap-2">
          {puntos.map((p, i) => (
            <li key={p.id} className="rounded-2xl bg-white p-3 shadow-sm">
              <div className="flex items-center gap-2">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-marca font-bold text-white">{i + 1}</span>
                <input
                  id={`ruta-nombre-${p.id}`}
                  key={p.nombre}
                  defaultValue={p.nombre}
                  maxLength={40}
                  aria-label={`Nombre del punto ${i + 1}`}
                  aria-invalid={errorNombre === p.id}
                  aria-describedby={errorNombre === p.id ? `err-nombre-${p.id}` : undefined}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (!v) {
                      e.target.value = p.nombre;
                      setErrorNombre(p.id);
                    } else {
                      setErrorNombre(null);
                      if (v !== p.nombre) void mostrar(renombrarPunto(grupo.id, p.id, v));
                    }
                  }}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-black/20 px-3"
                />
              </div>
              {errorNombre === p.id && <p id={`err-nombre-${p.id}`} className="mt-1 text-sm font-medium text-red-800">El nombre no puede estar vacío; se ha restablecido.</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button id={`ruta-subir-${p.id}`} type="button" disabled={i === 0} aria-disabled={ocupado || undefined} onClick={() => mover(p.id, i, "arriba")} aria-label={`Subir ${p.nombre}`} className="boton-secundario min-w-11 px-3! aria-disabled:opacity-40">
                  <ArrowUp size={18} aria-hidden />
                </button>
                <button id={`ruta-bajar-${p.id}`} type="button" disabled={i === puntos.length - 1} aria-disabled={ocupado || undefined} onClick={() => mover(p.id, i, "abajo")} aria-label={`Bajar ${p.nombre}`} className="boton-secundario min-w-11 px-3! aria-disabled:opacity-40">
                  <ArrowDown size={18} aria-hidden />
                </button>
                <button type="button" aria-disabled={ocupado || undefined} onClick={() => { const c = alCentro(); if (c) void correr(() => moverPunto(grupo.id, p.id, c)); }} aria-label={`Al centro del mapa: mover ${p.nombre}`} className="boton-secundario px-3! aria-disabled:opacity-40">
                  <Crosshair size={18} aria-hidden /> Al centro
                </button>
                <button type="button" aria-disabled={ocupado || undefined} onClick={() => eliminar(p.id, p.nombre, i)} aria-label={`Eliminar ${p.nombre}`} className="ml-auto flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 border-red-700 px-3 text-red-800 hover:bg-red-50">
                  <Trash2 size={18} aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
