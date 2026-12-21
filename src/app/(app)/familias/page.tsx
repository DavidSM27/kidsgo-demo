"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { List, Map as MapIcon, SlidersHorizontal } from "lucide-react";
import AvisoEstado from "@/components/AvisoEstado";
import FamiliaCard, { formatoKm } from "@/components/FamiliaCard";
import ProponerTrayecto from "@/components/ProponerTrayecto";
import { useData, useStore } from "@/lib/store";
import { familiaDeUsuario, solicitudesRecibidas, usuarioActual } from "@/lib/acceso";
import { candidatas, diasCompatibles, FILTROS_POR_DEFECTO, type Filtros } from "@/lib/emparejar";
import { distanciaKm } from "@/lib/geo";
import { useOcupado } from "@/lib/useOcupado";

// Leaflet necesita window: el mapa se carga solo en el cliente.
const MapaFamilias = dynamic(() => import("@/components/mapa/MapaFamilias"), {
  ssr: false,
  loading: () => <div role="status" className="h-72 w-full motion-safe:animate-pulse rounded-2xl bg-accion-suave" aria-label="Cargando mapa" />,
});

const OPCIONES_COCHE: { valor: Filtros["coche"]; texto: string }[] = [
  { valor: "todas", texto: "Todas" },
  { valor: "tiene_coche", texto: "Tienen coche" },
  { valor: "necesita_plaza", texto: "Necesitan plaza" },
];

export default function Familias() {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const responder = useStore((s) => s.responderSolicitud);
  const [vista, setVista] = useState<"lista" | "mapa">("lista");
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_POR_DEFECTO);
  const [abierto, setAbierto] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; enlace?: boolean } | null>(null);
  const [ocupado, ejecutar] = useOcupado();

  const avisoRef = useRef<HTMLParagraphElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Tras responder, el botón pulsado desaparece: el foco pasa al mensaje de estado.
  useEffect(() => {
    if (aviso) avisoRef.current?.focus();
  }, [aviso]);
  useEffect(() => {
    if (elegida) panelRef.current?.scrollIntoView({ block: "nearest" });
  }, [elegida]);

  const yo = familiaDeUsuario(data, usuarioActual(data, usuarioId));
  if (!yo || yo.estado !== "validada") {
    return (
      <>
        <title>Familias · KidsGo</title>
        <h1 className="titulo">Familias</h1>
        {yo ? <AvisoEstado estado={yo.estado} contexto="familias" /> : <p className="mt-4 text-tinta-suave">Todavía no hay familias que mostrar.</p>}
      </>
    );
  }

  const lista = candidatas(data, usuarioId, filtros);
  const seleccionada = lista.find((c) => c.familia.id === elegida);
  const colegio = data.colegios.find((c) => c.id === yo.colegioId)!;
  const recibidas = solicitudesRecibidas(data, usuarioId);
  const activos =
    Number(filtros.maxKm !== FILTROS_POR_DEFECTO.maxKm) + Number(filtros.coche !== "todas") + Number(filtros.soloHorarioCompatible) + Number(filtros.soloVerificadas);
  const cambiar = (parcial: Partial<Filtros>) => setFiltros((f) => ({ ...f, ...parcial }));

  const responderA = (id: string, aceptar: boolean, invitacion: boolean) =>
    ejecutar(async () => {
      const r = await responder(id, aceptar);
      if (r.error) setAviso({ texto: r.error });
      else if (!aceptar) setAviso({ texto: "Solicitud rechazada." });
      else setAviso({ texto: invitacion ? `¡Te has unido a ${r.grupoNombre}!` : "¡Grupo creado!", enlace: true });
    });

  return (
    <>
      <title>Familias · KidsGo</title>
      <h1 className="titulo">Familias cerca</h1>
      <p className="mt-1 text-tinta-suave">Familias de tu colegio. Propón un trayecto a las que te encajen.</p>

      {aviso && (
        <p ref={avisoRef} tabIndex={-1} role="status" className="mt-4 rounded-2xl bg-ok-suave p-3 text-sm font-semibold text-ok">
          {aviso.texto}{" "}
          {aviso.enlace && <Link href="/trayectos" className="underline">Ver mis trayectos</Link>}
        </p>
      )}

      {recibidas.length > 0 && (
        <section aria-labelledby="te-quieren" className="mt-4">
          <h2 id="te-quieren" className="text-lg font-bold">Te quieren en su trayecto</h2>
          <ul className="mt-2 flex flex-col gap-3">
            {recibidas.map(({ solicitud: s, familia, grupoNombre }) => {
              return (
                <li key={s.id}>
                  <FamiliaCard familia={familia} distanciaKm={distanciaKm(yo.casa, familia.casa)} dias={diasCompatibles(yo, familia)}>
                    <p className="mb-2 text-sm font-medium">{s.grupoId ? `Te invita a su grupo "${grupoNombre ?? "de trayecto"}"` : "Propone crear un grupo nuevo contigo"}</p>
                    <div className="flex gap-3">
                      <button type="button" onClick={() => responderA(s.id, true, !!s.grupoId)} aria-disabled={ocupado || undefined} className="boton flex-1">
                        Aceptar<span className="sr-only"> solicitud de {familia.progenitor.nombre}</span>
                      </button>
                      <button type="button" onClick={() => responderA(s.id, false, !!s.grupoId)} aria-disabled={ocupado || undefined} className="boton-secundario flex-1">
                        Rechazar<span className="sr-only"> solicitud de {familia.progenitor.nombre}</span>
                      </button>
                    </div>
                  </FamiliaCard>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-marco p-1" role="group" aria-label="Vista">
        {([["lista", "Lista", List], ["mapa", "Mapa", MapIcon]] as const).map(([v, texto, Icono]) => (
          <button
            key={v}
            type="button"
            aria-pressed={vista === v}
            onClick={() => setVista(v)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-lg font-semibold ${vista === v ? "bg-white text-accion-oscuro shadow-suave" : "text-tinta-suave"}`}
          >
            <Icono size={18} aria-hidden /> {texto}
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-expanded={abierto}
        aria-controls="panel-filtros"
        onClick={() => setAbierto(!abierto)}
        className="mt-3 flex min-h-12 w-full items-center gap-2 rounded-xl border-2 border-linea bg-white px-4 font-semibold"
      >
        <SlidersHorizontal size={18} aria-hidden /> Filtros
        {activos > 0 && (
          <span className="rounded-full bg-gomet-amarillo px-2 text-sm font-bold text-tinta">
            {activos}
            <span className="sr-only"> {activos === 1 ? "activo" : "activos"}</span>
          </span>
        )}
      </button>
      {abierto && (
        <div id="panel-filtros" className="mt-2 flex flex-col gap-4 tarjeta p-4">
          <div>
            <label htmlFor="filtro-km" className="flex justify-between font-medium">
              Distancia máxima <output htmlFor="filtro-km" className="font-bold">{formatoKm(filtros.maxKm)}</output>
            </label>
            <input id="filtro-km" type="range" min={0.5} max={5} step={0.5} value={filtros.maxKm} aria-valuetext={formatoKm(filtros.maxKm)} onChange={(e) => cambiar({ maxKm: Number(e.target.value) })} className="mt-1 h-12 w-full accent-accion" />
          </div>
          <fieldset>
            <legend className="font-medium">Coche</legend>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {OPCIONES_COCHE.map((o) => (
                <label key={o.valor} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-1 text-center text-sm font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accion has-[:focus-visible]:outline-offset-2 ${filtros.coche === o.valor ? "border-accion bg-accion text-white" : "border-linea text-tinta"}`}>
                  <input type="radio" name="coche" value={o.valor} checked={filtros.coche === o.valor} onChange={() => cambiar({ coche: o.valor })} className="sr-only" />
                  {o.texto}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={filtros.soloHorarioCompatible} onChange={(e) => cambiar({ soloHorarioCompatible: e.target.checked })} className="size-5 accent-accion" />
            Horario compatible
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={filtros.soloVerificadas} onChange={(e) => cambiar({ soloVerificadas: e.target.checked })} className="size-5 accent-accion" />
            Solo verificadas
          </label>
          {activos > 0 && (
            <button type="button" onClick={() => setFiltros(FILTROS_POR_DEFECTO)} className="boton-secundario">
              Quitar filtros
            </button>
          )}
        </div>
      )}

      <h2 className="sr-only">Lista de familias</h2>
      <p className="mt-3 text-sm text-tinta-suave" aria-live="polite">
        {lista.length} {lista.length === 1 ? "familia" : "familias"} a menos de {formatoKm(filtros.maxKm)}
      </p>

      {vista === "mapa" && (
        <section aria-label="Mapa de familias" className="mt-2">
          <MapaFamilias casa={yo.casa} colegio={colegio.ubicacion} colegioNombre={colegio.nombre} maxKm={filtros.maxKm} candidatas={lista} elegida={elegida} onElegir={setElegida} />
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-suave" aria-label="Leyenda">
            <li><span className="mr-1 inline-block size-3 rounded-full bg-tinta align-middle" aria-hidden />Mi casa</li>
            <li><span className="mr-1 inline-block size-3 rounded bg-accion align-middle" aria-hidden />{colegio.nombre}</li>
            <li><span className="mr-1 inline-block size-3 rounded-full bg-gomet-verde align-middle" aria-hidden />Cada familia, con su color</li>
            <li><span className="mr-1 inline-block size-3 rounded-full border-2 border-tinta bg-white align-middle" aria-hidden />Elegida</li>
          </ul>
          {seleccionada ? (
            <div ref={panelRef} className="mt-3">
              <FamiliaCard familia={seleccionada.familia} distanciaKm={seleccionada.distanciaKm} dias={seleccionada.dias}>
                <ProponerTrayecto familia={seleccionada.familia} />
              </FamiliaCard>
            </div>
          ) : (
            lista.length > 0 && <p className="mt-3 text-sm text-tinta-suave">Toca una familia en el mapa para ver su tarjeta, o usa la vista Lista.</p>
          )}
        </section>
      )}

      {lista.length === 0 ? (
        <div className="tarjeta mt-4">
          <p className="subtitulo">No hay familias con estos filtros</p>
          <p className="mt-1 text-tinta-suave">Prueba a ampliar la distancia o a quitar algún filtro.</p>
          <button type="button" onClick={() => setFiltros(FILTROS_POR_DEFECTO)} className="boton-secundario mt-3 w-full">Quitar filtros</button>
        </div>
      ) : (
        vista === "lista" && (
          <ul className="mt-3 flex flex-col gap-3">
            {lista.map((c) => (
              <li key={c.familia.id}>
                <FamiliaCard familia={c.familia} distanciaKm={c.distanciaKm} dias={c.dias}>
                  <ProponerTrayecto familia={c.familia} />
                </FamiliaCard>
              </li>
            ))}
          </ul>
        )
      )}
    </>
  );
}
