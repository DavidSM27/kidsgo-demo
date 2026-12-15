"use client";

import { useEffect, useRef, useState } from "react";

/** Lee un QR con la cámara. html5-qrcode se carga solo en cliente y la cámara se apaga al desmontar. */
export default function LectorQrCamara({ onTexto }: { onTexto: (texto: string) => void }) {
  const [error, setError] = useState("");
  const alLeer = useRef(onTexto);
  useEffect(() => {
    alLeer.current = onTexto;
  });

  useEffect(() => {
    let cancelado = false;
    let lector: import("html5-qrcode").Html5Qrcode | null = null;
    let arrancado: Promise<unknown> = Promise.resolve();
    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (cancelado) return;
      const l = new Html5Qrcode("lector-camara");
      lector = l;
      let hecho = false;
      arrancado = l
        .start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, (texto) => {
          if (hecho) return;
          hecho = true;
          alLeer.current(texto);
        }, () => {})
        .catch(() => {
          if (!cancelado) setError("No hemos podido usar la cámara. Revisa el permiso del navegador o prueba con 'Subir imagen del QR'.");
        });
    })();
    return () => {
      cancelado = true;
      void arrancado.then(() => lector?.stop().then(() => lector?.clear()).catch(() => {}));
    };
  }, []);

  return (
    <div>
      <div id="lector-camara" className="overflow-hidden rounded-2xl bg-black/5" />
      {error && <p role="alert" className="mt-2 font-medium text-red-700">{error}</p>}
    </div>
  );
}
