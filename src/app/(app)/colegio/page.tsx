"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, RefreshCw, TriangleAlert } from "lucide-react";
import Pestanas from "@/components/Pestanas";
import { useStore } from "@/lib/store";
import { familiasVisibles, solicitudesPendientes, usuarioActual } from "@/lib/acceso";
import { firmarQr, SinContextoSeguro } from "@/lib/qr";
import { totalVerificacionesPendientes, verificacionesPendientes, type TipoVerificacion } from "@/lib/confianza";
import type { Familia } from "@/lib/types";

type Pestana = "qr" | "solicitudes" | "familias" | "verificaciones";
const TEXTO_TIPO: Record<TipoVerificacion, string> = { identidad: "Identidad", vehiculo: "Documentación del vehículo", certificado: "Certificado de delitos de naturaleza sexual" };

const fechaCorta = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "—");
const textoHijos = (f: Familia) => f.hijos.map((h) => `${h.nombre} (${h.curso})`).join(", ");
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function PanelQr() {
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const regenerarQr = useStore((s) => s.regenerarQr);
  const colegio = data.colegios.find((c) => c.id === usuarioActual(data, usuarioId)?.colegioId);
  const [img, setImg] = useState<{ version: number; url: string } | null>(null);
  const [fallo, setFallo] = useState("");

  useEffect(() => {
    if (!colegio) return;
    let vigente = true;
    firmarQr(colegio)
      .then((t) => QRCode.toDataURL(t, { width: 512, margin: 2 }))
      .then((url) => vigente && (setFallo(""), setImg({ version: colegio.qrVersion, url })))
      .catch((e) => vigente && setFallo(e instanceof SinContextoSeguro ? e.message : "No se ha podido generar el QR. Inténtalo de nuevo."));
    return () => {
      vigente = false;
    };
  }, [colegio]);

  if (!colegio) return null;
  const url = img?.version === colegio.qrVersion ? img.url : null;

  const regenerar = () => {
    if (window.confirm("El QR anterior dejará de funcionar. Tendrás que dar el nuevo a las familias. ¿Regenerar?")) regenerarQr();
  };

  return (
    <div>
      <div className="cartel-qr rounded-2xl bg-white p-5 text-center shadow-sm">
        <h2 className="text-xl font-bold">{colegio.nombre}</h2>
        <p className="text-lg print:text-3xl">Escanea para unirte a KidsGo</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={`Código QR de ${colegio.nombre}`} className="mx-auto mt-3 h-64 w-64 print:h-[22rem] print:w-[22rem]" /> : fallo ? <p role="alert" className="mx-auto mt-3 max-w-64 font-medium text-red-800">{fallo}</p> : <div role="status" aria-label="Generando el QR" className="mx-auto mt-3 h-64 w-64 motion-safe:animate-pulse rounded-xl bg-marca-suave" />}
        <p className="mt-2 text-sm text-tinta-suave">Versión {colegio.qrVersion}</p>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {url && (
          <a href={url} download={`kidsgo-qr-${slug(colegio.nombre)}.png`} className="boton min-h-12">
            <Download size={20} aria-hidden /> Descargar
          </a>
        )}
        <button type="button" onClick={() => window.print()} className="boton-secundario min-h-12">
          <Printer size={20} aria-hidden /> Imprimir
        </button>
        <button type="button" onClick={regenerar} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-red-700 bg-white px-4 font-semibold text-red-800 hover:bg-red-50">
          <RefreshCw size={20} aria-hidden /> Regenerar QR
        </button>
      </div>
    </div>
  );
}

function Solicitudes() {
  const data = useStore((s) => s.data);
  const pendientes = solicitudesPendientes(data, useStore((s) => s.usuarioId));
  const aprobar = useStore((s) => s.aprobarFamilia);
  const rechazar = useStore((s) => s.rechazarFamilia);
  if (!pendientes.length) return <p className="rounded-2xl bg-white p-4 text-center text-tinta-suave shadow-sm">No hay solicitudes pendientes</p>;
  return (
    <ul className="flex flex-col gap-3">
      {pendientes.map((f) => (
        <li key={f.id} className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold">{f.progenitor.nombre}</p>
          <p className="text-sm text-tinta-suave">{f.hijos.length} {f.hijos.length === 1 ? "hijo/a" : "hijos/as"}: {textoHijos(f)}</p>
          <p className="text-sm text-tinta-suave">Barrio: {f.barrio} · Solicitud: {fechaCorta(f.solicitadaEn)}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => aprobar(f.id)} className="boton">Aprobar</button>
            <button type="button" onClick={() => window.confirm(`¿Rechazar la solicitud de ${f.progenitor.nombre}?`) && rechazar(f.id)} className="min-h-11 rounded-xl border-2 border-red-700 font-semibold text-red-800 hover:bg-red-50">Rechazar</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Familias() {
  const data = useStore((s) => s.data);
  const familias = familiasVisibles(data, useStore((s) => s.usuarioId)).filter((f) => f.estado === "validada" || f.estado === "rechazada");
  const baja = useStore((s) => s.darDeBaja);
  if (!familias.length) return <p className="rounded-2xl bg-white p-4 text-center text-tinta-suave shadow-sm">No hay familias en la red</p>;
  return (
    <ul className="flex flex-col gap-3">
      {familias.map((f) => (
        <li key={f.id} className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold">
            {f.progenitor.nombre}
            {f.estado === "rechazada" && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Rechazada</span>}
          </p>
          <p className="text-sm text-tinta-suave">{textoHijos(f)} · {f.barrio}</p>
          <button
            type="button"
            onClick={() => window.confirm(`¿Dar de baja a ${f.progenitor.nombre}? Saldrá de todos sus grupos.`) && baja(f.id)}
            className="mt-3 min-h-11 rounded-xl border-2 border-red-700 px-4 font-semibold text-red-800 hover:bg-red-50"
          >
            Dar de baja
          </button>
        </li>
      ))}
    </ul>
  );
}

function Verificaciones() {
  const data = useStore((s) => s.data);
  const pendientes = verificacionesPendientes(data, useStore((s) => s.usuarioId));
  const revisar = useStore((s) => s.revisarVerificacion);
  const [mensaje, setMensaje] = useState({ texto: "", error: false });
  const raiz = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const foco = useRef<number | null>(null); // posición del botón que tocaba; al quitarse la fila, el siguiente ocupa su sitio

  useEffect(() => {
    if (foco.current === null) return;
    (raiz.current?.querySelectorAll<HTMLElement>("[data-aprobar]")[foco.current] ?? titulo.current)?.focus();
    foco.current = null;
  }, [data]);

  const resolver = (nombre: string, id: string, t: TipoVerificacion, aprobar: boolean) => {
    const posicion = [...(raiz.current?.querySelectorAll("[data-aprobar]") ?? [])].findIndex((b) => b.getAttribute("data-aprobar") === `${id}:${t}`);
    const r = revisar(id, t, aprobar);
    if (r.error) return setMensaje({ texto: r.error, error: true });
    foco.current = posicion;
    setMensaje({ texto: `${TEXTO_TIPO[t]} de ${nombre}: ${t === "certificado" ? (aprobar ? "verificado" : "rechazado") : aprobar ? "verificada" : "rechazada"}`, error: false });
  };

  return (
    <div ref={raiz}>
      <h2 ref={titulo} tabIndex={-1} className="mb-2 text-lg font-bold">Documentos en revisión</h2>
      <p role="status" className={`mb-2 font-medium ${mensaje.error ? "text-red-800" : "text-marca-oscuro"}`}>{mensaje.texto}</p>
      <p className="mb-3 flex items-start gap-2 rounded-xl border-2 border-acento bg-acento/20 p-3 text-sm font-semibold">
        <TriangleAlert size={20} className="shrink-0" aria-hidden /> Demo: verificación simulada. No se sube ningún documento real
      </p>
      {!pendientes.length ? (
        <p className="rounded-2xl bg-white p-4 text-center text-tinta-suave shadow-sm">No hay verificaciones pendientes</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {pendientes.map(({ familia: f, tipos }) => (
            <li key={f.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="font-semibold">{f.progenitor.nombre}</p>
              <ul className="mt-2 flex flex-col gap-3">
                {tipos.map((t) => (
                  <li key={t}>
                    <p className="text-sm font-medium">{TEXTO_TIPO[t]}: en revisión</p>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <button type="button" data-aprobar={`${f.id}:${t}`} onClick={() => resolver(f.progenitor.nombre, f.id, t, true)} aria-label={`Marcar como verificado: ${TEXTO_TIPO[t]} de ${f.progenitor.nombre}`} className="boton">Marcar como verificado</button>
                      <button
                        type="button"
                        onClick={() => window.confirm(`¿Rechazar ${TEXTO_TIPO[t].toLowerCase()} de ${f.progenitor.nombre}? Tendrá que volver a enviarlo.`) && resolver(f.progenitor.nombre, f.id, t, false)}
                        aria-label={`Rechazar: ${TEXTO_TIPO[t]} de ${f.progenitor.nombre}`}
                        className="min-h-11 rounded-2xl border-2 border-red-700 px-2 font-semibold text-red-800 hover:bg-red-50"
                      >
                        Rechazar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Colegio() {
  const data = useStore((s) => s.data);
  const usuarioId = useStore((s) => s.usuarioId);
  const n = solicitudesPendientes(data, usuarioId).length;
  const nv = totalVerificacionesPendientes(data, usuarioId);
  const [pestana, setPestana] = useState<Pestana>("qr");
  const pestanas: { id: Pestana; texto: string }[] = [
    { id: "qr", texto: "QR del centro" },
    { id: "solicitudes", texto: n ? `Solicitudes (${n})` : "Solicitudes" },
    { id: "familias", texto: "Familias" },
    { id: "verificaciones", texto: nv ? `Verificaciones (${nv})` : "Verificaciones" },
  ];

  return (
    <>
      <title>Colegio · KidsGo</title>
      <h1 className="text-2xl font-bold">Panel del colegio</h1>
      <Pestanas etiqueta="Secciones del panel" idBase="colegio" pestanas={pestanas} activa={pestana} onCambiar={setPestana}>
        {pestana === "qr" && <PanelQr />}
        {pestana === "solicitudes" && <Solicitudes />}
        {pestana === "familias" && <Familias />}
        {pestana === "verificaciones" && <Verificaciones />}
      </Pestanas>
    </>
  );
}
