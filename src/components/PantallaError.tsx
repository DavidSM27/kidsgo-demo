"use client";

export default function PantallaError() {
  const reiniciar = () => {
    localStorage.removeItem("kidsgo-demo");
    window.location.reload();
  };
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <title>Error · KidsGo</title>
      <h1 className="text-2xl font-bold">Algo ha fallado</h1>
      <p className="text-tinta-suave">Puedes volver a empezar la demo con los datos iniciales.</p>
      <button onClick={reiniciar} className="boton min-h-12 px-6 text-lg">
        Reiniciar demo
      </button>
    </div>
  );
}
