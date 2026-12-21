"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Crosshair, MapPin, School, Trash2 } from "lucide-react";
import Gomet from "@/components/Gomet";
import MapaRuta from "@/components/mapa/MapaRutaDinamico";
import { useData, useStore } from "@/lib/store";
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
  const data = useData();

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

      <div className="mt-3 grid grid-cols-1 gap-2">
        <button id="ruta-anadir" type="button" aria-pressed={anadiendo} onClick={() => setAnadiendo((a) => !a)} className={`boton-secundario ${anadiendo ? "bg-accion-suave!" : ""}`}>
          <MapPin size={18} aria-hidden /> Añadir punto
        </button>
        <button type="button" onClick={() => { const c = alCentro(); if (c) anadir(c); }} className="boton-secundario">
          <Crosshair size={18} aria-hidden /> Añadir en el centro
        </button>
      </div>
      <p role="status" className={anadiendo ? "mt-2 rounded-xl bg-aviso-suave p-3 text-sm font-medium text-aviso-texto" : "sr-only"}>{anadiendo ? "Toca el mapa donde quieras el nuevo punto." : ""}</p>
      {nuevo && (
        <form onSubmit={guardarNuevo} className="tarjeta mt-2 p-4">
          <label htmlFor="ruta-nombre-nuevo" className="font-semibold">Nombre del punto de recogida</label>
          <input
            id="ruta-nombre-nuevo"
            ref={campoNuevo}
            autoFocus
            value={nuevo.nombre}
            maxLength={40}
            onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
            onKeyDown={(e) => e.key === "Escape" && cancelarNuevo()}
            className="campo mt-1"
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="submit" aria-disabled={ocupado || undefined} className="boton">Guardar</button>
            <button type="button" onClick={cancelarNuevo} className="boton-secundario">Cancelar</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-2 font-medium text-error">{error}</p>}

      <h2 className="subtitulo mt-5">Paradas, en orden</h2>
      <p className="text-sm text-tinta-suave">Arrastra los marcadores del mapa para moverlos, o usa estos botones.</p>
      {puntos.length === 0 ? (
        <p className="tarjeta mt-2 text-tinta-suave p-4">Aún no hay puntos de recogida. Toca «Añadir punto» y elige un sitio en el mapa.</p>
      ) : (
        <ol className="mt-3 flex flex-col">
          {puntos.map((p, i) => {
            const fam = data.familias.find((f) => f.id === p.familiaId);
            return (
              <li key={p.id} className={`relative pb-3 pl-14 before:absolute before:left-5 before:w-0.5 before:-translate-x-1/2 before:bg-tinta/25 before:content-[''] ${i === 0 ? "before:top-6" : "before:top-0"} before:bottom-0`}>
                <span className="absolute left-0 top-1.5">
                  {fam ? (
                    <Gomet id={fam.id} nombre={fam.progenitor.nombre} size="md" />
                  ) : (
                    <span aria-hidden className="flex size-10 items-center justify-center rounded-full border-2 border-dashed border-tinta-suave font-bold text-tinta-suave">{i + 1}</span>
                  )}
                </span>
                <div className="tarjeta p-3">
                  <input
                    id={`ruta-nombre-${p.id}`}
                    key={p.nombre}
                    defaultValue={p.nombre}
                    maxLength={40}
                    aria-label={`Nombre del punto ${i + 1}${fam ? `, de ${fam.progenitor.nombre}` : ""}`}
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
                    className="campo font-semibold"
                  />
                  {errorNombre === p.id && <p id={`err-nombre-${p.id}`} className="mt-1 text-sm font-medium text-error">El nombre no puede estar vacío; se ha restablecido.</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button id={`ruta-subir-${p.id}`} type="button" disabled={i === 0} aria-disabled={ocupado || undefined} onClick={() => mover(p.id, i, "arriba")} aria-label={`Subir ${p.nombre}`} className="boton-secundario w-12 px-0">
                      <ArrowUp size={18} aria-hidden />
                    </button>
                    <button id={`ruta-bajar-${p.id}`} type="button" disabled={i === puntos.length - 1} aria-disabled={ocupado || undefined} onClick={() => mover(p.id, i, "abajo")} aria-label={`Bajar ${p.nombre}`} className="boton-secundario w-12 px-0">
                      <ArrowDown size={18} aria-hidden />
                    </button>
                    <button type="button" aria-disabled={ocupado || undefined} onClick={() => { const c = alCentro(); if (c) void correr(() => moverPunto(grupo.id, p.id, c)); }} aria-label={`Al centro del mapa: mover ${p.nombre}`} className="boton-secundario px-3">
                      <Crosshair size={18} aria-hidden /> Al centro
                    </button>
                    <button type="button" aria-disabled={ocupado || undefined} onClick={() => eliminar(p.id, p.nombre, i)} aria-label={`Eliminar ${p.nombre}`} className="boton-peligro ml-auto w-12 px-0">
                      <Trash2 size={18} aria-hidden />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
          <li className="relative pl-14 before:absolute before:left-5 before:top-0 before:h-6 before:w-0.5 before:-translate-x-1/2 before:bg-tinta/25 before:content-['']">
            <span aria-hidden className="absolute left-0 top-1.5 flex size-10 items-center justify-center rounded-full bg-tinta text-white"><School size={20} /></span>
            <p className="flex min-h-12 items-center font-semibold">{colegio.nombre}<span className="ml-2 text-sm font-normal text-tinta-suave">final de la ruta</span></p>
          </li>
        </ol>
      )}
    </div>
  );
}
