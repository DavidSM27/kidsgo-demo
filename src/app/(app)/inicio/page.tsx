"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Car, ChevronRight, CircleCheck, Clock, FileCheck, Presentation, Search, UserCheck } from "lucide-react";
import Gomet, { GometVacio } from "@/components/Gomet";
import RutaDelDia from "@/components/trayecto/RutaDelDia";
import Tablero, { columnasSemana } from "@/components/trayecto/Tablero";
import AvisoEstado from "@/components/AvisoEstado";
import IconoAviso from "@/components/IconoAviso";
import DialogoValorar, { etiquetaViaje, type ViajeAValorar } from "@/components/trayecto/DialogoValorar";
import { useData, useStore } from "@/lib/store";
import { familiaDeUsuario, gruposVisibles, horaDeFranja, miFamilia, nombreCorto, proximoViaje, puedeConducir, solicitudesPendientes, turnosDeGrupo, usuarioActual } from "@/lib/acceso";
import { ABREV_DIA, diaDeFecha, fechaLocal, franjaPasada, horaLocal, lunesDeSemana } from "@/lib/fechas";
import { avisosPorDia, turnosDeHoyComoConductor } from "@/lib/viaje";
import { totalVerificacionesPendientes, viajesPorValorar } from "@/lib/confianza";
import { nombreGrupo } from "@/lib/grupo";

const MAX_VISIBLES = 3;

const ESTADO = {
  pendiente: { texto: "Pendiente", Icono: Clock, clase: "bg-marco text-tinta" },
  en_curso: { texto: "En camino", Icono: Car, clase: "bg-accion-suave text-accion-oscuro" },
  completado: { texto: "Ha llegado", Icono: CircleCheck, clase: "bg-ok-suave text-ok" },
} as const;

/** Gomet del conductor en «Hoy»: se pega si el viaje pasa a «En camino» o «Ha llegado» con la pantalla abierta; al cargar, nunca. */
function GometHoy({ id, nombre, estado }: { id: string; nombre: string; estado: keyof typeof ESTADO }) {
  const [previo, setPrevio] = useState(estado);
  const [pegar, setPegar] = useState(false);
  if (estado !== previo) {
    setPrevio(estado);
    setPegar(estado === "en_curso"); // «Ha llegado» ya lo anima el propio Gomet al pasar a hecho
  }
  return <Gomet id={id} nombre={nombre} size="lg" hecho={estado === "completado"} className={pegar ? "gomet-pegar" : ""} />;
}

export default function Inicio() {
  const data = useData();
  const usuario = usuarioActual(data, useStore((s) => s.usuarioId));
  const familia = familiaDeUsuario(data, usuario);
  const colegio = data.colegios.find((c) => c.id === usuario?.colegioId);
  const usuarioId = useStore((s) => s.usuarioId);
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

  const esAdmin = usuario?.rol === "admin";
  const nSolicitudes = solicitudesPendientes(data, usuarioId).length;
  const nDocumentos = totalVerificacionesPendientes(data, usuarioId);

  const grupos = miFamilia(data, usuarioId) ? gruposVisibles(data, usuarioId) : [];
  const hoy = fechaLocal(ahora);
  const diaHoy = diaDeFecha(hoy);
  const grupoHoy = diaHoy ? grupos.find((g) => g.dias.includes(diaHoy)) : undefined;
  const grupoSemana = grupoHoy ?? grupos[0];
  const lunes = fechaLocal(lunesDeSemana(ahora));
  const turnosSemana = grupoSemana ? turnosDeGrupo(data, usuarioId, grupoSemana.id, lunes) : [];
  const conductorDe = (grupo: NonNullable<typeof grupoSemana>, turno?: { conductorFamiliaId: string }) => {
    const f = turno && grupo.familiaIds.includes(turno.conductorFamiliaId) ? data.familias.find((x) => x.id === turno.conductorFamiliaId) : undefined;
    return f && puedeConducir(data, f, grupo).ok ? f : null;
  };
  const proximo = grupoSemana ? proximoViaje(data, usuarioId, grupoSemana.id, ahora) : null;
  const nombreDia = (ahora.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }));

  return (
    <>
      <title>Inicio · KidsGo</title>
      <h1 tabIndex={-1} className="titulo">Hola, {esAdmin && colegio ? colegio.nombre : usuario?.nombre.split(" ")[0]}</h1>
      <p className="mt-1 text-tinta-suave first-letter:uppercase">{esAdmin && colegio ? colegio.direccion : nombreDia}</p>

      {esAdmin && (
        <section aria-labelledby="resumen-colegio" className="tarjeta mt-4 p-4">
          <h2 id="resumen-colegio" className="subtitulo">Tareas pendientes</h2>
          <ul className="mt-2 flex flex-col">
            {[
              { n: nSolicitudes, un: "solicitud de familia por aprobar", varias: "solicitudes de familias por aprobar", cero: "No hay solicitudes pendientes", Icono: UserCheck },
              { n: nDocumentos, un: "documento por revisar", varias: "documentos por revisar", cero: "No hay documentos por revisar", Icono: FileCheck },
            ].map(({ n, un, varias, cero, Icono }) => (
              <li key={un}>
                <Link href="/colegio" className="flex min-h-14 items-center gap-3 rounded-xl px-1 hover:bg-accion-suave">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${n > 0 ? "bg-gomet-amarillo text-tinta" : "bg-ok-suave text-ok"}`}><Icono size={20} aria-hidden /></span>
                  <span className="flex-1 font-medium">{n === 0 ? cero : `${n} ${n === 1 ? un : varias}`}</span>
                  <ChevronRight size={20} className="text-tinta-suave" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/colegio" className="boton mt-3 w-full">Ir al panel del colegio</Link>
        </section>
      )}

      {!esAdmin && familia && familia.estado !== "validada" && <AvisoEstado estado={familia.estado} contexto="inicio" className="mt-4" />}

      {!esAdmin && familia?.estado === "validada" && (
        <section aria-labelledby="hoy" className="tarjeta mt-4 p-4">
          <h2 id="hoy" className="subtitulo">Hoy</h2>
          {grupoHoy ? (
            <ul className="mt-2 flex flex-col">
              {(["ida", "vuelta"] as const).map((tramo) => {
                const turno = data.turnos.find((t) => !t.simulado && t.grupoId === grupoHoy.id && t.fecha === hoy && t.tramo === tramo);
                const cond = conductorDe(grupoHoy, turno);
                const e = ESTADO[turno?.estado ?? "pendiente"];
                const Icono = e.Icono;
                return (
                  <li key={tramo} className="flex items-center gap-3 border-t-2 border-linea py-3 first:border-t-0">
                    {cond ? <GometHoy id={cond.id} nombre={cond.progenitor.nombre} estado={turno?.estado ?? "pendiente"} /> : <GometVacio size="lg" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-tinta-suave">{tramo === "ida" ? "Ida al colegio" : "Vuelta a casa"} · <span className="cifras font-semibold text-tinta">{horaDeFranja(grupoHoy, tramo)}</span></p>
                      <p className="truncate font-semibold">{cond ? (cond.id === familia.id ? "Conduces tú" : `Conduce ${nombreCorto(cond)}`) : "Sin conductor"}</p>
                      {cond ? (
                        <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${e.clase}`}><Icono size={14} aria-hidden /> {e.texto}</span>
                      ) : (
                        <Link href={`/trayectos/${grupoHoy.id}`} className="mt-1 inline-flex min-h-6 items-center text-sm font-semibold text-accion-oscuro underline underline-offset-2">Elegir conductor</Link>
                      )}
                    </div>
                  </li>
                );
              })}
              <li className="border-t-2 border-linea pt-3 empty:hidden">
                {(() => {
                  const ida = data.turnos.find((t) => !t.simulado && t.grupoId === grupoHoy.id && t.fecha === hoy && t.tramo === "ida");
                  return ida && ida.conductorFamiliaId === familia.id ? <RutaDelDia turno={ida} compacto /> : null;
                })()}
              </li>
            </ul>
          ) : (
            <p className="mt-2">
              {grupos.length === 0
                ? "Hoy no tienes ningún trayecto. Cuando formes un grupo, aquí verás quién conduce."
                : proximo
                  ? `Hoy no hay trayecto. El próximo es ${ABREV_DIA[diaDeFecha(proximo.fecha)!]} a las ${proximo.hora}${proximo.conductor ? `, conduce ${nombreCorto(proximo.conductor)}` : ", sin conductor asignado"}.`
                  : "Hoy no hay trayecto."}
            </p>
          )}
        </section>
      )}

      {!esAdmin && familia?.estado === "validada" && viajesHoy.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {/* Una sola acción principal: el próximo viaje. El siguiente aparece al terminar este. */}
          {viajesHoy.slice(0, 1).map(({ turno, grupo }) => (
            <li key={turno.id}>
              <Link href={`/viaje/${turno.id}`} className="boton w-full text-lg">
                <Car size={22} aria-hidden /> {turno.estado === "en_curso" ? "Continuar" : "Empezar"} viaje de {turno.tramo}
                <span className="sr-only"> de {nombreGrupo(grupo)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!esAdmin && familia?.estado === "validada" && !enGrupo && (
        <section aria-labelledby="sin-grupo" className="tarjeta mt-3 p-4">
          <h2 id="sin-grupo" className="subtitulo">Aún no tienes grupo</h2>
          <p className="mt-1">Busca familias de tu colegio que vivan cerca y propón un trayecto para turnaros al coche.</p>
          <Link href="/familias" className="boton mt-3 w-full"><Search size={20} aria-hidden /> Buscar familias cerca</Link>
        </section>
      )}

      {grupoSemana && (
        <section aria-labelledby="semana" className="tarjeta mt-4 px-2 py-4">
          <div className="flex items-center justify-between gap-2 px-2">
            <h2 id="semana" className="subtitulo">Esta semana</h2>
            <Link href={`/trayectos/${grupoSemana.id}`} className="boton-texto min-h-12 text-sm">Ver semana <ChevronRight size={16} aria-hidden /></Link>
          </div>
          <p className="px-2 text-sm text-tinta-suave">{nombreGrupo(grupoSemana)}</p>
          <div className="mt-2">
            <Tablero
              etiqueta={`Conductores de la semana, grupo ${nombreGrupo(grupoSemana)}`}
              columnas={columnasSemana(grupoSemana, lunes, hoy)}
              celda={(c, tramo) => {
                const turno = turnosSemana.find((t) => t.fecha === c.fecha && t.tramo === tramo);
                const cond = conductorDe(grupoSemana, turno);
                const estado = turno?.estado === "completado" ? ", hecho" : turno?.estado === "en_curso" ? ", en curso" : "";
                if (cond) return <span role="img" aria-label={`${tramo === "ida" ? "Ida" : "Vuelta"}: ${nombreCorto(cond)}${estado}`} className="flex min-h-12 items-center justify-center"><Gomet id={cond.id} nombre={cond.progenitor.nombre} size="sm" hecho={turno?.estado === "completado"} /></span>;
                const futura = !franjaPasada(c.fecha, horaDeFranja(grupoSemana, tramo), ahora);
                return futura && !esAdmin ? (
                  <Link href={`/trayectos/${grupoSemana.id}`} aria-label={`${tramo === "ida" ? "Ida" : "Vuelta"} sin conductor. Asignar en el trayecto`} className="flex min-h-12 items-center justify-center rounded-xl hover:bg-white/70"><GometVacio size="sm" mas /></Link>
                ) : (
                  <span role="img" aria-label={`${tramo === "ida" ? "Ida" : "Vuelta"} sin conductor`} className="flex min-h-12 items-center justify-center"><GometVacio size="sm" /></span>
                );
              }}
            />
          </div>
        </section>
      )}

      {enGrupo && (
        <section aria-labelledby="avisos-hoy" className="mt-6">
          <h2 id="avisos-hoy" className="subtitulo">Avisos recientes</h2>
          {avisosHoy.length === 0 ? (
            <p className="tarjeta mt-2 text-tinta-suave p-4">Todavía no hay avisos hoy. Cuando recojan a los niños o lleguen al colegio, los verás aquí.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {avisosHoy.slice(0, 3).map((a) => (
                <li key={a.id} className="tarjeta flex items-start gap-3 p-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accion-suave text-accion-oscuro"><IconoAviso tipo={a.tipo} size={18} /></span>
                  <p className="min-w-0 text-sm">
                    <span className="block font-semibold">{a.texto}</span>
                    <span className="block text-tinta-suave">{horaLocal(new Date(a.fecha))} · {a.grupoNombre}{a.simulado ? " (simulación)" : ""}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/avisos" className="boton-secundario mt-2 w-full">Ver todos los avisos</Link>
        </section>
      )}
      {enGrupo && (
        <section aria-labelledby="modo-presentacion" className="mt-6 rounded-2xl border-2 border-dashed border-linea p-4">
          <h2 id="modo-presentacion" className="flex items-center gap-2 font-semibold"><Presentation size={20} aria-hidden /> Modo presentación</h2>
          <p className="mt-1 text-sm text-tinta-suave">Simula un viaje completo en 30 segundos para enseñar la app.</p>
          <Link href="/presentacion" className="boton-secundario mt-3 w-full">Abrir modo presentación</Link>
        </section>
      )}
      {porValorar.length > 0 && (
        <section aria-labelledby="por-valorar" className="mt-6">
          <h2 id="por-valorar" ref={titulo} tabIndex={-1} className="subtitulo">Valora tus últimos viajes</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {visibles.map((v) => (
              <li key={v.turnoId} className="tarjeta flex items-center justify-between gap-3 p-3">
                <p className="min-w-0 text-sm">
                  <span className="block font-semibold first-letter:uppercase">{etiquetaViaje(v.fecha, v.tramo)}</span>
                  <span className="block text-tinta-suave">{nombreGrupo(v.grupo)} · con {v.conductor}</span>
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
        onEnviar={async (turnoId, estrellas, comentario) => (await valorar(turnoId, estrellas, comentario)).error}
        onCerrar={(sigue) => {
          setValorando(null);
          // El botón que abrió el diálogo ya no existe (el viaje está valorado): el foco pasa al título de la sección o, si ya no hay, al de la página.
          if (!sigue) (titulo.current ?? document.querySelector<HTMLElement>("main h1"))?.focus();
        }}
      />
    </>
  );
}
