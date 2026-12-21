"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, RefreshCw, TriangleAlert } from "lucide-react";
import Gomet from "@/components/Gomet";
import Pestanas from "@/components/Pestanas";
import { useData, useStore } from "@/lib/store";
import { familiasVisibles, solicitudesPendientes, usuarioActual } from "@/lib/acceso";
import { useOcupado } from "@/lib/useOcupado";
import { totalVerificacionesPendientes, verificacionesPendientes, type TipoVerificacion } from "@/lib/confianza";
import type { Familia } from "@/lib/types";

type Pestana = "qr" | "solicitudes" | "familias" | "verificaciones";
const TEXTO_TIPO: Record<TipoVerificacion, string> = { identidad: "Identidad", vehiculo: "Documentación del vehículo", certificado: "Certificado de delitos de naturaleza sexual" };

const fechaCorta = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "—");
const textoHijos = (f: Familia) => f.hijos.map((h) => `${h.nombre} (${h.curso})`).join(", ");
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function PanelQr() {
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const regenerarQr = useStore((s) => s.regenerarQr);
  const textoQr = useStore((s) => s.textoQr);
  const colegio = data.colegios.find((c) => c.id === usuarioActual(data, usuarioId)?.colegioId);
  const colegioId = colegio?.id;
  const qrVersion = colegio?.qrVersion;
  const [img, setImg] = useState<{ version: number; url: string } | null>(null);
  const [fallo, setFallo] = useState("");
  const [ocupado, ejecutar] = useOcupado();

  const [intento, setIntento] = useState(0); // "Reintentar" lo incrementa para volver a pedir el QR
  // El texto firmado lo da el servidor; se vuelve a pedir cuando cambia la versión (tras regenerar).
  useEffect(() => {
    if (!colegioId || qrVersion === undefined) return;
    let vigente = true;
    textoQr(colegioId)
      .then((r) => (r.texto ? QRCode.toDataURL(r.texto, { width: 512, margin: 2 }) : Promise.reject(new Error(r.error))))
      .then((url) => vigente && (setFallo(""), setImg({ version: qrVersion, url })))
      .catch((e) => vigente && setFallo(e instanceof Error && e.message ? e.message : "No se ha podido generar el QR. Inténtalo de nuevo."));
    return () => {
      vigente = false;
    };
  }, [colegioId, qrVersion, textoQr, intento]);

  if (!colegio) return null;
  const url = img?.version === colegio.qrVersion ? img.url : null;

  const regenerar = () => {
    if (!window.confirm("El QR anterior dejará de funcionar. Tendrás que dar el nuevo a las familias. ¿Regenerar?")) return;
    void ejecutar(async () => setFallo((await regenerarQr()).error ?? ""));
  };

  return (
    <div>
      <div className="cartel-qr tarjeta p-5 text-center">
        <h2 className="subtitulo">{colegio.nombre}</h2>
        <p className="text-lg print:text-3xl">Escanea para unirte a KidsGo</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={`Código QR de ${colegio.nombre}`} className="mx-auto mt-3 h-64 w-64 print:h-[22rem] print:w-[22rem]" /> : fallo ? <div className="mx-auto mt-3 max-w-64"><p role="alert" className="font-medium text-error">{fallo}</p><button type="button" onClick={() => { setFallo(""); setIntento((n) => n + 1); }} className="boton-secundario mt-2 w-full">Reintentar</button></div> : <div role="status" aria-label="Generando el QR" className="mx-auto mt-3 h-64 w-64 motion-safe:animate-pulse rounded-xl bg-accion-suave" />}
        <p className="mt-2 text-sm text-tinta-suave">Versión {colegio.qrVersion}</p>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {url && (
          <a href={url} download={`kidsgo-qr-${slug(colegio.nombre)}.png`} className="boton">
            <Download size={20} aria-hidden /> Descargar
          </a>
        )}
        <button type="button" onClick={() => window.print()} className="boton-secundario">
          <Printer size={20} aria-hidden /> Imprimir
        </button>
        <button type="button" onClick={regenerar} aria-disabled={ocupado || undefined} className="boton-peligro">
          <RefreshCw size={20} aria-hidden /> Regenerar QR
        </button>
      </div>
    </div>
  );
}

function Solicitudes() {
  const data = useData();
  const pendientes = solicitudesPendientes(data, useStore((s) => s.usuarioId));
  const aprobar = useStore((s) => s.aprobarFamilia);
  const rechazar = useStore((s) => s.rechazarFamilia);
  const [ocupado, ejecutar] = useOcupado();
  const [error, setError] = useState("");
  const resolver = (f: () => Promise<{ error?: string }>) => ejecutar(async () => setError((await f()).error ?? ""));
  if (!pendientes.length) return <p className="rounded-2xl bg-white p-4 text-center text-tinta-suave border-2 border-linea shadow-suave">Todo al día: no hay solicitudes pendientes. Cuando una familia escanee el QR, aparecerá aquí.</p>;
  return (
    <>
    {error && <p role="alert" className="mb-2 font-medium text-error">{error}</p>}
    <ul className="flex flex-col gap-3">
      {pendientes.map((f) => (
        <li key={f.id} className="tarjeta p-4">
          <div className="flex items-center gap-3">
            <Gomet id={f.id} nombre={f.progenitor.nombre} size="md" />
            <div className="min-w-0">
              <p className="font-semibold">{f.progenitor.nombre}</p>
              <p className="text-sm text-tinta-suave">Barrio: {f.barrio} · Solicitud: {fechaCorta(f.solicitadaEn)}</p>
            </div>
          </div>
          <p className="mt-2 text-sm text-tinta-suave">{f.hijos.length} {f.hijos.length === 1 ? "hijo/a" : "hijos/as"}: {textoHijos(f)}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" aria-disabled={ocupado || undefined} onClick={() => resolver(() => aprobar(f.id))} className="boton px-2">Aprobar familia<span className="sr-only"> {f.progenitor.nombre}</span></button>
            <button type="button" aria-disabled={ocupado || undefined} onClick={() => window.confirm(`¿Rechazar la solicitud de ${f.progenitor.nombre}?`) && resolver(() => rechazar(f.id))} className="boton-peligro px-2">Rechazar<span className="sr-only"> a {f.progenitor.nombre}</span></button>
          </div>
        </li>
      ))}
    </ul>
    </>
  );
}

function Familias() {
  const data = useData();
  const familias = familiasVisibles(data, useStore((s) => s.usuarioId)).filter((f) => f.estado === "validada" || f.estado === "rechazada");
  const baja = useStore((s) => s.darDeBaja);
  const [ocupado, ejecutar] = useOcupado();
  const [error, setError] = useState("");
  if (!familias.length) return <p className="rounded-2xl bg-white p-4 text-center text-tinta-suave border-2 border-linea shadow-suave">Todavía no hay familias en la red. Reparte el QR del colegio para que se unan.</p>;
  return (
    <>
    {error && <p role="alert" className="mb-2 font-medium text-error">{error}</p>}
    <ul className="flex flex-col gap-3">
      {familias.map((f) => (
        <li key={f.id} className="tarjeta p-4">
          <div className="flex items-center gap-3">
            <Gomet id={f.id} nombre={f.progenitor.nombre} size="md" />
            <div className="min-w-0">
              <p className="font-semibold">
                {f.progenitor.nombre}
                {f.estado === "rechazada" && <span className="ml-2 rounded-full bg-error-suave px-2 py-0.5 text-xs font-semibold text-error">Rechazada</span>}
              </p>
              <p className="text-sm text-tinta-suave">{f.barrio}</p>
            </div>
          </div>
          <p className="mt-2 text-sm text-tinta-suave">{textoHijos(f)}</p>
          <button
            type="button"
            aria-disabled={ocupado || undefined}
            onClick={() => window.confirm(`¿Dar de baja a ${f.progenitor.nombre}? Saldrá de todos sus grupos.`) && void ejecutar(async () => setError((await baja(f.id)).error ?? ""))}
            className="boton-peligro mt-3 w-full"
          >
            Dar de baja
          </button>
        </li>
      ))}
    </ul>
    </>
  );
}

function Verificaciones() {
  const data = useData();
  const pendientes = verificacionesPendientes(data, useStore((s) => s.usuarioId));
  const revisar = useStore((s) => s.revisarVerificacion);
  const [mensaje, setMensaje] = useState({ texto: "", error: false });
  const [ocupado, ejecutar] = useOcupado();
  const raiz = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const foco = useRef<number | null>(null); // posición del botón que tocaba; al quitarse la fila, el siguiente ocupa su sitio

  useEffect(() => {
    if (foco.current === null) return;
    (raiz.current?.querySelectorAll<HTMLElement>("[data-aprobar]")[foco.current] ?? titulo.current)?.focus();
    foco.current = null;
  }, [data]);

  const resolver = (nombre: string, id: string, t: TipoVerificacion, aprobar: boolean) => ejecutar(async () => {
    const posicion = [...(raiz.current?.querySelectorAll("[data-aprobar]") ?? [])].findIndex((b) => b.getAttribute("data-aprobar") === `${id}:${t}`);
    foco.current = posicion; // antes de la petición: la vista nueva llega con la respuesta y el efecto ya debe saberlo
    const r = await revisar(id, t, aprobar);
    if (r.error) {
      foco.current = null;
      return setMensaje({ texto: r.error, error: true });
    }
    setMensaje({ texto: `${TEXTO_TIPO[t]} de ${nombre}: ${t === "certificado" ? (aprobar ? "verificado" : "rechazado") : aprobar ? "verificada" : "rechazada"}`, error: false });
  });

  return (
    <div ref={raiz}>
      <h2 ref={titulo} tabIndex={-1} className="subtitulo mb-2">Documentos en revisión</h2>
      <p role="status" className={`mb-2 font-medium ${mensaje.error ? "text-error" : "text-ok"}`}>{mensaje.texto}</p>
      <p className="mb-3 flex items-start gap-2 rounded-xl bg-aviso-suave p-3 text-sm font-semibold text-aviso-texto">
        <TriangleAlert size={20} className="shrink-0" aria-hidden /> Demo: verificación simulada. No se sube ningún documento real
      </p>
      {!pendientes.length ? (
        <p className="rounded-2xl bg-white p-4 text-center text-tinta-suave border-2 border-linea shadow-suave">Todo al día: no hay documentos por revisar.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {pendientes.map(({ familia: f, tipos }) => (
            <li key={f.id} className="tarjeta p-4">
              <p className="font-semibold">{f.progenitor.nombre}</p>
              <ul className="mt-2 flex flex-col gap-3">
                {tipos.map((t) => (
                  <li key={t}>
                    <p className="text-sm font-medium">{TEXTO_TIPO[t]}: en revisión</p>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <button type="button" aria-disabled={ocupado || undefined} data-aprobar={`${f.id}:${t}`} onClick={() => resolver(f.progenitor.nombre, f.id, t, true)} aria-label={`Marcar como verificado: ${TEXTO_TIPO[t]} de ${f.progenitor.nombre}`} className="boton px-2">Verificar documento</button>
                      <button
                        type="button"
                        onClick={() => window.confirm(`¿Rechazar ${TEXTO_TIPO[t].toLowerCase()} de ${f.progenitor.nombre}? Tendrá que volver a enviarlo.`) && resolver(f.progenitor.nombre, f.id, t, false)}
                        aria-label={`Rechazar: ${TEXTO_TIPO[t]} de ${f.progenitor.nombre}`}
                        aria-disabled={ocupado || undefined}
                        className="boton-peligro px-2"
                      >
                        Rechazar documento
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
  const data = useData();
  const usuarioId = useStore((s) => s.usuarioId);
  const n = solicitudesPendientes(data, usuarioId).length;
  const nv = totalVerificacionesPendientes(data, usuarioId);
  const [pestana, setPestana] = useState<Pestana>("qr");
  const pestanas: { id: Pestana; texto: string; insignia?: number }[] = [
    { id: "qr", texto: "QR" },
    { id: "solicitudes", texto: "Solicitudes", insignia: n },
    { id: "familias", texto: "Familias" },
    { id: "verificaciones", texto: "Documentos", insignia: nv },
  ];

  return (
    <>
      <title>Colegio · KidsGo</title>
      <h1 className="titulo">Panel del colegio</h1>
      <Pestanas etiqueta="Secciones del panel" idBase="colegio" pestanas={pestanas} activa={pestana} onCambiar={setPestana}>
        {pestana === "qr" && <PanelQr />}
        {pestana === "solicitudes" && <Solicitudes />}
        {pestana === "familias" && <Familias />}
        {pestana === "verificaciones" && <Verificaciones />}
      </Pestanas>
    </>
  );
}
