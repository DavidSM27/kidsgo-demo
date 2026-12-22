export type MunicipioId = "collado-villalba" | "torrelodones" | "galapagar" | "las-rozas";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Municipio {
  id: MunicipioId;
  nombre: string;
  centro: LatLng;
}

export type Dia = "lun" | "mar" | "mie" | "jue" | "vie";
export const DIAS_LABORABLES: Dia[] = ["lun", "mar", "mie", "jue", "vie"];

export interface Colegio {
  id: string;
  nombre: string;
  municipioId: MunicipioId;
  ubicacion: LatLng;
  direccion: string;
  qrSecret: string;
  qrVersion: number;
}

// Solo nombre y curso: nada más sobre menores.
export interface Hijo {
  id: string;
  nombre: string;
  curso: string;
}

export type EstadoFamilia = "sin_solicitud" | "pendiente" | "validada" | "rechazada" | "baja";
export type EstadoVerificacion = "no_enviado" | "en_revision" | "verificado";

export interface Familia {
  id: string;
  colegioId: string;
  progenitor: { nombre: string; email: string };
  hijos: Hijo[];
  casa: LatLng;
  barrio: string;
  horarios: Record<Dia, { entrada: string; salida: string } | null>;
  coche: { tiene: boolean; plazasLibres: number };
  estado: EstadoFamilia;
  verificaciones: {
    identidad: EstadoVerificacion;
    vehiculo: EstadoVerificacion;
    certificado: EstadoVerificacion;
  };
  // Historial PREVIO a la demo: no incluye data.valoraciones. Para mostrar la valoración usa resumenValoraciones (confianza.ts).
  valoracionMedia: number;
  numValoraciones: number;
  creadaEn: string;
  solicitadaEn?: string; // cuando escaneó el QR y pasó a "pendiente"
}

export interface Usuario {
  id: string;
  email: string;
  password: string; // hash scrypt (scrypt$sal$hash); en la vista de cada usuario va vacío
  rol: "familia" | "admin";
  colegioId: string;
  familiaId?: string;
  nombre: string;
}

export interface SolicitudGrupo {
  id: string;
  deFamiliaId: string;
  aFamiliaId: string;
  // Si viene, es una invitación a ese grupo de quien la envía; si no, al aceptarla se crea un grupo nuevo.
  grupoId?: string;
  colegioId: string;
  estado: "pendiente" | "aceptada" | "rechazada";
  creadaEn: string;
}

export interface PuntoRecogida {
  id: string;
  nombre: string;
  ubicacion: LatLng;
  familiaId?: string;
}

export interface Grupo {
  id: string;
  colegioId: string;
  nombre: string;
  familiaIds: string[];
  dias: Dia[];
  horaIda: string;
  horaVuelta: string;
  puntos: PuntoRecogida[];
}

export type Tramo = "ida" | "vuelta";

export interface Turno {
  id: string;
  grupoId: string;
  fecha: string; // YYYY-MM-DD
  tramo: Tramo;
  conductorFamiliaId: string;
  estado: "pendiente" | "en_curso" | "completado";
  /** Turno de la demo "Modo presentación": no cuenta en la Semana, el recuento ni las valoraciones. */
  simulado?: boolean;
}

// conversacionId: `grupo:<grupoId>` o `dm:<idA>:<idB>` con ids ordenados.
export interface Mensaje {
  id: string;
  conversacionId: string;
  autorFamiliaId: string;
  texto: string;
  fecha: string;
  /** Respuesta automática de la demo (no la ha escrito una persona). */
  simulado?: true;
}

export type TipoAviso = "recogido" | "llegada_colegio" | "recogido_vuelta" | "llegada_casa";

export interface Aviso {
  id: string;
  grupoId: string;
  turnoId: string;
  /** Destinataria: sin ella, el aviso es para todo el grupo. El conductor del turno ve todos. */
  familiaId?: string;
  tipo: TipoAviso;
  fecha: string;
  texto: string;
}

export interface Valoracion {
  id: string;
  deFamiliaId: string;
  aFamiliaId: string;
  grupoId: string;
  turnoId: string;
  estrellas: 1 | 2 | 3 | 4 | 5;
  comentario: string;
  fecha: string;
}

export interface DemoData {
  seedVersion: number; // versión del seed con el que se creó el documento
  semanaBase: string; // lunes (YYYY-MM-DD) de la semana en que están los turnos
  municipios: Municipio[];
  colegios: Colegio[];
  usuarios: Usuario[];
  familias: Familia[];
  solicitudes: SolicitudGrupo[];
  grupos: Grupo[];
  turnos: Turno[];
  mensajes: Mensaje[];
  avisos: Aviso[];
  valoraciones: Valoracion[];
}
