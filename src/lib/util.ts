import type { Resultado } from "./acciones";
import type { DemoData } from "./types";

/** Si no procede, `data` es el mismo objeto y `error` explica por qué. */
export const falla = (data: DemoData, error: string): Resultado => ({ data, error });

let secuencia = 0;
/** Id que nunca repite uno existente ni uno borrado antes (hora de creación + contador de la sesión). */
export const nuevoId = (prefijo: string, ids: string[]) => {
  let id: string;
  do id = `${prefijo}-${Date.now().toString(36)}${(secuencia++).toString(36)}`;
  while (ids.includes(id));
  return id;
};
