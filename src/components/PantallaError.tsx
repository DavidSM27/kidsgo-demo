"use client";

export default function PantallaError() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <title>Error · KidsGo</title>
      <h1 className="text-2xl font-bold">Algo ha fallado</h1>
      <p className="text-tinta-suave">Prueba a recargar la página. Tus datos están a salvo en el servidor de la demo.</p>
      <button onClick={() => window.location.reload()} className="boton min-h-12 px-6 text-lg">
        Recargar la página
      </button>
      {/* Enlace normal (no del router): si el error viene de la app, se carga todo de nuevo. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="min-h-11 py-2 text-marca-oscuro underline">Volver al inicio</a>
    </div>
  );
}
