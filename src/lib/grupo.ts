/** Nombre del grupo para mostrar: "Los Valles - mañanas" se ve "Los Valles · mañanas" (el espacio duro evita partir la línea antes del punto). Los datos no cambian. */
export const nombreGrupo = (g: { nombre: string } | string): string => (typeof g === "string" ? g : g.nombre).replace(" - ", "\u00A0· ");
