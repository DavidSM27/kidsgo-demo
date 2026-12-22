"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, ChevronRight, Pencil, Shuffle, TriangleAlert } from "lucide-react";
import Gomet, { GometVacio } from "@/components/Gomet";
import { useData, useStore } from "@/lib/store";
import { familiaDeUsuario, horaDeFranja, miembrosDeGrupo, nombreCorto, puedeConducir, recuentoViajes, turnosDeGrupo, usuarioActual } from "@/lib/acceso";
import { fechaLocal, franjaPasada, leerFecha, lunesDeSemana, NOMBRE_DIA, rangoSemana, rangoSemanaLargo, sumarDias } from "@/lib/fechas";
import type { Dia, Grupo, Tramo } from "@/lib/types";
import { miValoracion, puedeValorar } from "@/lib/confianza";
import { turnosDeHoyComoConductor } from "@/lib/viaje";
import { useOcupado } from "@/lib/useOcupado";
import DialogoConductor, { type Seleccion } from "./DialogoConductor";
import DialogoValorar, { etiquetaViaje, type ViajeAValorar } from "./DialogoValorar";
import EditorHorario from "./EditorHorario";
import RutaDelDia from "./RutaDelDia";
import RecuentoViajes from "./RecuentoViajes";
import Tablero, { columnasSemana } from "./Tablero";

const MAX_SEMANAS = 8;
const TRAMO: Record<Tramo, string> = { ida: "Ida", vuelta: "Vuelta" };

interface Props {
  grupo: Grupo;
  /** Semanas desde la actual (0 = actual). Vive en la página para no perderse al cambiar de pestaña. */
  semana: number;
  onSemana: (n: number) => void;
}

export default function SemanaGrupo({ grupo, semana, onSemana }: Props) {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const { asignarConductor, repartirSemana, editarHorarioGrupo } = useStore.getState();
  const [ahora] = useState(() => new Date());
  const hoy = fechaLocal(ahora);
  const lunes = sumarDias(fechaLocal(lunesDeSemana(ahora)), semana * 7);
  const finDeSemana = ahora.getDay() === 0 || ahora.getDay() === 6;
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [editando, setEditando] = useState(false);
  const botonEditar = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [sel, setSel] = useState<Seleccion | null>(null);
  const [valorando, setValorando] = useState<ViajeAValorar | null>(null);
  const [ocupado, ejecutar] = useOcupado();
  const valorar = useStore((s) => s.valorar);

  const miembros = miembrosDeGrupo(data, usuarioId, grupo.id);
  const turnos = turnosDeGrupo(data, usuarioId, grupo.id, lunes);
  const recuento = recuentoViajes(data, usuarioId, grupo.id);
  const viajesHoy = turnosDeHoyComoConductor(data, usuarioId, ahora);
  const yoId = familiaDeUsuario(data, usuarioActual(data, usuarioId))?.id;
  const miembro = (id: string) => miembros.find((x) => x.familia.id === id)?.familia;
  const nombre = (id: string) => {
    const f = miembro(id);
    return f ? nombreCorto(f) : "Familia";
  };
  const apto = (id: string) => {
    const f = miembro(id);
    return !!f && puedeConducir(data, f, grupo).ok;
  };

  const repartir = () => {
    if (!window.confirm(`Se sustituirán las asignaciones pendientes de la semana ${rangoSemanaLargo(lunes)} por un reparto equilibrado. ¿Repartir automáticamente?`)) return;
    void ejecutar(async () => {
      const r = await repartirSemana(grupo.id, lunes);
      setError(r.error ?? "");
      setMensaje(r.error ? "" : r.asignados === 0 ? "No hay viajes por repartir esta semana." : `${r.asignados} ${r.asignados === 1 ? "viaje repartido" : "viajes repartidos"}`);
    });
  };
  const cerrarEditor = () => {
    setEditando(false);
    botonEditar.current?.focus();
  };

  const columnas = columnasSemana(grupo, lunes, hoy);
  const [diaElegido, setDiaElegido] = useState<string | null>(null);
  const diaRuta = columnas.find((c) => c.fecha === diaElegido) ?? columnas.find((c) => c.hoy && c.activa) ?? columnas.find((c) => c.activa) ?? columnas[0];
  const diaTexto = (fecha: string, dia: Dia) => `${NOMBRE_DIA[dia][0].toUpperCase() + NOMBRE_DIA[dia].slice(1)} ${leerFecha(fecha).getDate()}`;
  // Viajes de la semana con algo que hacer: conducir hoy, valorar o ya valorado.
  const pendientesDeHacer = columnas.flatMap((c) =>
    (["ida", "vuelta"] as const).flatMap((tramo) => {
      const turno = turnos.find((t) => t.fecha === c.fecha && t.tramo === tramo);
      if (!turno) return [];
      const conduzco = viajesHoy.some((v) => v.turno.id === turno.id);
      const valorable = puedeValorar(data, usuarioId, turno.id);
      const nota = miValoracion(data, usuarioId, turno.id);
      return conduzco || valorable || nota ? [{ turno, tramo, c, conduzco, valorable, nota }] : [];
    }),
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" disabled={semana === 0} onClick={() => onSemana(semana - 1)} aria-label="Semana anterior" className="boton-secundario w-12 px-0">
          <ChevronLeft size={22} aria-hidden />
        </button>
        <p className="text-center font-semibold" aria-live="polite">
          {semana === 0 ? (finDeSemana ? "Próxima semana" : "Esta semana") : `Semana del ${leerFecha(lunes).getDate()}`}
          <span className="block text-sm font-normal text-tinta-suave">{rangoSemana(lunes)}</span>
        </p>
        <button type="button" disabled={semana >= MAX_SEMANAS} onClick={() => onSemana(semana + 1)} aria-label="Semana siguiente" className="boton-secundario w-12 px-0">
          <ChevronRight size={22} aria-hidden />
        </button>
      </div>

      <div className="tarjeta mt-3 px-2 py-4">
        <Tablero
          etiqueta={`Conductores de la semana ${rangoSemanaLargo(lunes)}`}
          columnas={columnas}
          horas={{ ida: grupo.horaIda, vuelta: grupo.horaVuelta }}
          celda={(c, tramo) => {
            const { fecha, dia } = c;
            const turno = turnos.find((t) => t.fecha === fecha && t.tramo === tramo);
            const hora = horaDeFranja(grupo, tramo);
            const editable = !franjaPasada(fecha, hora, ahora) && (!turno || turno.estado === "pendiente");
            const inapto = !!turno && turno.estado === "pendiente" && !apto(turno.conductorFamiliaId);
            const quien = !turno ? "Sin conductor" : inapto ? `${nombre(turno.conductorFamiliaId)} ya no puede conducir` : nombre(turno.conductorFamiliaId);
            const estado = turno?.estado === "completado" ? ", hecho" : turno?.estado === "en_curso" ? ", en curso" : "";
            const visual = turno ? (
              <span className={`relative inline-flex rounded-full ${turno.estado === "en_curso" ? "ring-2 ring-accion ring-offset-2" : ""} ${inapto ? "opacity-60 ring-2 ring-error ring-offset-2" : ""}`}>
                <Gomet id={turno.conductorFamiliaId} nombre={nombre(turno.conductorFamiliaId)} size="md" hecho={turno.estado === "completado"} />
                {inapto && <TriangleAlert size={16} className="absolute -right-1 -top-1 rounded-full bg-white text-error" aria-hidden />}
              </span>
            ) : (
              <GometVacio size="md" mas={editable} />
            );
            return editable ? (
              <button
                type="button"
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setSel({ fecha, dia, tramo, turno });
                }}
                aria-label={`${TRAMO[tramo]} ${hora}, ${quien}. ${diaTexto(fecha, dia)}. ${turno ? "Cambiar conductor" : "Asignar conductor"}`}
                className="flex min-h-12 w-full items-center justify-center rounded-xl hover:bg-white/70"
              >
                {visual}
              </button>
            ) : (
              <span role="img" aria-label={`${TRAMO[tramo]} ${hora}, ${quien}${estado}. ${diaTexto(fecha, dia)}`} className="flex min-h-12 w-full items-center justify-center">
                {visual}
              </span>
            );
          }}
        />
        <ul aria-label="Familias del grupo" className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t-2 border-linea px-2 pt-3">
          {miembros.map(({ familia }) => (
            <li key={familia.id} className="flex items-center gap-2 text-sm">
              <Gomet id={familia.id} nombre={familia.progenitor.nombre} size="sm" />
              {nombreCorto(familia)}{familia.id === yoId ? " (tú)" : ""}
            </li>
          ))}
        </ul>
        <p className="mt-2 px-2 text-sm text-tinta-suave">Toca un círculo para elegir quién conduce. El círculo discontinuo es un hueco sin conductor.</p>
      </div>

      {pendientesDeHacer.length > 0 && (
        <section aria-labelledby="para-hacer" className="mt-4">
          <h2 id="para-hacer" className="subtitulo">Para hacer</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {pendientesDeHacer.map(({ turno, tramo, c, conduzco, valorable, nota }) => (
              <li key={turno.id} className="tarjeta flex flex-wrap items-center gap-3 p-3">
                <Gomet id={turno.conductorFamiliaId} nombre={nombre(turno.conductorFamiliaId)} size="sm" />
                <p className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold">{diaTexto(c.fecha, c.dia)} · {TRAMO[tramo]} {horaDeFranja(grupo, tramo)}</span>
                  <span className="block text-tinta-suave">Conduce {nombre(turno.conductorFamiliaId)}</span>
                </p>
                {conduzco && (
                  <Link href={`/viaje/${turno.id}`} className="boton w-full">
                    {turno.estado === "en_curso" ? "Continuar viaje" : "Empezar viaje"}
                  </Link>
                )}
                {valorable ? (
                  <button
                    type="button"
                    className="boton-secundario w-full"
                    aria-label={`Valorar el viaje de ${etiquetaViaje(c.fecha, tramo)} con ${nombre(turno.conductorFamiliaId)}`}
                    onClick={() => setValorando({ turnoId: turno.id, conductor: nombre(turno.conductorFamiliaId), fecha: c.fecha, tramo })}
                  >
                    Valorar viaje
                  </button>
                ) : nota ? (
                  <span id={`valorado-${turno.id}`} tabIndex={-1} className="inline-flex items-center gap-1 rounded-full bg-ok-suave px-2 py-1 text-xs font-bold text-ok">
                    <CheckCircle2 size={14} aria-hidden /> Valorado <span aria-hidden>★{nota}</span>
                    <span className="sr-only">{nota} de 5 estrellas</span>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="ruta-dia" className="tarjeta mt-4 p-4">
        <h2 id="ruta-dia" className="subtitulo">Ruta del día</h2>
        <div role="group" aria-label="Día de la ruta" className="mt-2 grid grid-cols-5 gap-1">
          {columnas.map((c) => (
            <button
              key={c.dia}
              type="button"
              aria-pressed={c.fecha === diaRuta.fecha}
              aria-label={diaTexto(c.fecha, c.dia)}
              onClick={() => setDiaElegido(c.fecha)}
              className={`min-h-12 rounded-xl border-2 text-sm font-bold ${c.fecha === diaRuta.fecha ? "border-accion bg-accion text-white" : "border-linea text-tinta hover:bg-accion-suave"}`}
            >
              {NOMBRE_DIA[c.dia][0].toUpperCase()}{c.numero}
            </button>
          ))}
        </div>
        <div className="mt-3">
          <RutaDelDia turno={turnos.find((t) => t.fecha === diaRuta.fecha && t.tramo === "ida")} />
        </div>
      </section>

      <div className="mt-4 flex flex-col gap-2">
        <button type="button" onClick={repartir} aria-disabled={ocupado || undefined} className="boton-secundario">
          <Shuffle size={18} aria-hidden /> Repartir conductores
        </button>
        <p role="status" className="font-medium text-ok">{mensaje}</p>
        {error && <p role="alert" className="font-medium text-error">{error}</p>}
      </div>

      <RecuentoViajes recuento={recuento} nombre={nombre} yoId={yoId} />

      <button ref={botonEditar} type="button" onClick={() => setEditando(!editando)} aria-expanded={editando} className="boton-secundario mt-4 w-full">
        <Pencil size={18} aria-hidden /> Cambiar días y horas
      </button>
      {editando && (
        <EditorHorario
          grupo={grupo}
          onCancelar={cerrarEditor}
          onGuardar={async (h) => {
            const r = await editarHorarioGrupo(grupo.id, h);
            if (!r.error) {
              cerrarEditor();
              setMensaje("Horario guardado");
              setError("");
            }
            return r.error;
          }}
        />
      )}

      <DialogoValorar
        viaje={valorando}
        onEnviar={async (turnoId, estrellas, comentario) => (await valorar(turnoId, estrellas, comentario)).error}
        onCerrar={(sigue) => {
          // El botón "Valorar" ya no existe: el foco pasa a "Valorado ★n" de esa franja.
          const turnoId = valorando?.turnoId;
          setValorando(null);
          if (!sigue) document.getElementById(`valorado-${turnoId}`)?.focus();
        }}
      />
      <DialogoConductor
        sel={sel}
        data={data}
        grupo={grupo}
        miembros={miembros}
        yoId={yoId}
        onElegir={async (familiaId) => {
          if (!sel) return;
          const r = await asignarConductor(grupo.id, sel.fecha, sel.tramo, familiaId);
          if (!r.error) setMensaje("");
          return r.error;
        }}
        onCerrar={() => {
          setSel(null);
          opener.current?.focus();
        }}
      />
    </div>
  );
}
