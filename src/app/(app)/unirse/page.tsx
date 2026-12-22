"use client";

import { useState } from "react";
import Link from "next/link";
import { Camera, CircleCheck, ImageUp, Presentation } from "lucide-react";
import AvisoEstado from "@/components/AvisoEstado";
import { useData, useStore } from "@/lib/store";
import { familiaDeUsuario, usuarioActual } from "@/lib/acceso";
import LectorQrCamara from "@/components/LectorQrCamara";
import { useOcupado } from "@/lib/useOcupado";

type Modo = "camara" | "presentacion" | null;

export default function Unirse() {
  const data = useData();
  const usuario = usuarioActual(data, useStore((s) => s.usuarioId));
  const familia = familiaDeUsuario(data, usuario);
  const solicitarAcceso = useStore((s) => s.solicitarAcceso);
  const textoQr = useStore((s) => s.textoQr);
  const [modo, setModo] = useState<Modo>(null);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState("");
  const [ocupado, ejecutar] = useOcupado();

  // El servidor firma y comprueba los QR: aquí solo se le manda el texto leído.
  async function enviarTexto(texto: string) {
    setModo(null);
    setError("");
    const r = await solicitarAcceso(texto);
    if (r.error) setError(r.error);
    else setEnviado(r.colegioNombre ?? "tu colegio");
  }
  const procesar = (texto: string) => ejecutar(() => enviarTexto(texto));

  const elegirColegio = (colegioId: string) =>
    ejecutar(async () => {
      setError("");
      const q = await textoQr(colegioId);
      if (q.error || !q.texto) setError(q.error ?? "No se ha podido obtener el código.");
      else await enviarTexto(q.texto);
    });

  async function subirImagen(file: File | undefined) {
    if (!file || ocupado) return;
    // El archivo solo se lee en memoria para decodificarlo: no se guarda en ningún sitio.
    let texto: string;
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const lector = new Html5Qrcode("lector-archivo");
      try {
        texto = await lector.scanFile(file, false);
      } finally {
        lector.clear();
      }
    } catch {
      setError("No hemos encontrado ningún código QR en la imagen. Prueba con otra foto.");
      return;
    }
    await procesar(texto); // si el QR se leyó pero no es válido, muestra el mensaje del servidor
  }

  if (enviado) {
    return (
      <>
        <title>Unirse · KidsGo</title>
        <h1 className="titulo">¡Listo!</h1>
        <div className="mt-4 rounded-2xl border-2 border-linea bg-ok-suave p-4">
          <p role="status" className="flex items-start gap-2 font-medium text-ok"><CircleCheck size={22} className="shrink-0" aria-hidden /> Solicitud enviada a {enviado}.</p>
          <p className="mt-2">El colegio la revisará. Cuando la valide, podrás buscar familias cerca. Lo verás en Inicio.</p>
        </div>
        <Link href="/inicio" className="boton mt-4 text-lg">Ir a Inicio</Link>
      </>
    );
  }

  if (!familia || (familia.estado !== "sin_solicitud" && familia.estado !== "rechazada")) {
    return (
      <>
        <title>Unirse · KidsGo</title>
        <h1 className="titulo">Unirse a tu colegio</h1>
        {familia ? <AvisoEstado estado={familia.estado} contexto="unirse" /> : <p className="mt-4 tarjeta p-4">Esta pantalla es para familias.</p>}
        <Link href="/inicio" className="boton-secundario mt-4">Ir a Inicio</Link>
      </>
    );
  }

  const boton = "flex min-h-14 w-full items-center gap-3 rounded-xl border-2 border-linea bg-white px-4 text-left font-semibold hover:bg-accion-suave aria-disabled:opacity-50";

  return (
    <>
      <title>Unirse · KidsGo</title>
      <h1 className="titulo">Escanea el QR de tu colegio</h1>
      <p className="mt-1 text-tinta-suave">Así pedirás entrar en la red de familias. El colegio tendrá que validarte.</p>
      {error && <p role="alert" className="mt-4 rounded-2xl bg-error-suave p-4 font-medium text-error">{error} Puedes intentarlo de nuevo.</p>}
      {ocupado && <p role="status" className="mt-4 text-tinta-suave">Comprobando el código…</p>}

      <div className="mt-4 flex flex-col gap-3">
        <button type="button" aria-disabled={ocupado || undefined} onClick={() => setModo(modo === "camara" ? null : "camara")} aria-expanded={modo === "camara"} className={boton}>
          <Camera size={22} aria-hidden /> Escanear con la cámara
        </button>
        {modo === "camara" && <LectorQrCamara onTexto={procesar} />}

        <label className={`${boton} cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accion ${ocupado ? "pointer-events-none opacity-50" : ""}`}>
          <ImageUp size={22} aria-hidden /> Subir imagen del QR
          <input type="file" accept="image/*" aria-disabled={ocupado || undefined} className="sr-only" onChange={(e) => { void subirImagen(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <div id="lector-archivo" hidden />

        <button type="button" aria-disabled={ocupado || undefined} onClick={() => setModo(modo === "presentacion" ? null : "presentacion")} aria-expanded={modo === "presentacion"} className={boton}>
          <Presentation size={22} aria-hidden /> Modo presentación
        </button>
        {modo === "presentacion" && (
          <ul className="flex flex-col gap-2">
            <li className="text-sm text-tinta-suave">Elige un colegio para simular que escaneas su QR.</li>
            {data.colegios.map((c) => (
              <li key={c.id}>
                <button type="button" aria-disabled={ocupado || undefined} onClick={() => void elegirColegio(c.id)} className="min-h-12 w-full rounded-xl border-2 border-linea bg-white px-4 py-2 text-left font-medium hover:bg-accion-suave">
                  {c.nombre}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
