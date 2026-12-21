import Gomet, { GometVacio } from "@/components/Gomet";
import Tablero, { type ColumnaTablero } from "@/components/trayecto/Tablero";
import type { Dia } from "@/lib/types";

const DIAS: Dia[] = ["lun", "mar", "mie", "jue", "vie"];
const COLUMNAS: ColumnaTablero[] = DIAS.map((dia, i) => ({ dia, fecha: `ej-${i}`, numero: 10 + i, hoy: i === 1, activa: true }));
// Familias de ejemplo: un gomet por familia y por franja.
const FAMILIAS = [
  { id: "ej-a", nombre: "Ana Ruiz" },
  { id: "ej-b", nombre: "Bruno Gil" },
  { id: "ej-c", nombre: "Carla Vega" },
  { id: "ej-d", nombre: "Diego Sanz" },
];
const REPARTO: Record<string, (number | null)[]> = {
  ida: [0, 1, 2, 0, 3],
  vuelta: [1, 2, null, 3, 1],
};

/** Ilustración de la bienvenida: la semana de turnos como el tablero de clase. Solo decorativa. */
export default function TableroEjemplo() {
  return (
    <div role="img" aria-label="Ejemplo: una semana con un círculo de color por cada familia que conduce, y un hueco libre." className="tarjeta px-2 py-4">
      <Tablero
        etiqueta="Ejemplo de semana"
        columnas={COLUMNAS}
        celda={(c, tramo) => {
          const i = REPARTO[tramo][DIAS.indexOf(c.dia)];
          const f = i === null ? null : FAMILIAS[i];
          return <span className="flex min-h-12 items-center justify-center">{f ? <Gomet id={f.id} nombre={f.nombre} size="md" /> : <GometVacio size="md" mas />}</span>;
        }}
      />
    </div>
  );
}
