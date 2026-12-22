import type { EstadoFamilia } from "./types";

/** Pantalla desde la que se avisa del estado de la familia. */
export type ContextoEstado = "familias" | "chat" | "trayectos" | "unirse" | "inicio" | "perfil";

export interface MensajeEstado {
  texto: string;
  /** Enlace a /unirse cuando la familia puede (re)enviar su solicitud. */
  enlace?: { href: string; texto: string };
  /** `aviso`: a la espera; `error`: sin acceso. */
  tono: "info" | "aviso" | "error";
}

/** Lo que la familia podrá hacer cuando el colegio la valide, según la pantalla. */
const PODRAS: Record<ContextoEstado, string> = {
  familias: "ver a las familias de tu zona",
  chat: "chatear con otras familias",
  trayectos: "organizar trayectos",
  inicio: "organizar trayectos con otras familias",
  perfil: "enviar tus documentos",
  unirse: "organizar trayectos con otras familias",
};

/** Texto único del estado de una familia no validada; `null` si no hay nada que avisar. */
export function mensajeEstado(estado: EstadoFamilia, contexto: ContextoEstado): MensajeEstado | null {
  const podras = PODRAS[contexto];
  switch (estado) {
    case "sin_solicitud":
      return {
        texto: `Escanea el QR de tu colegio para ${podras}.`,
        enlace: contexto === "unirse" ? undefined : { href: "/unirse", texto: "Escanear el QR de tu colegio" },
        tono: "info",
      };
    case "pendiente":
      return { texto: `Tu solicitud está pendiente de validación por el colegio. Cuando la valide, podrás ${podras}.`, tono: "aviso" };
    case "rechazada":
      return {
        texto: "El colegio no ha validado tu solicitud.",
        enlace: contexto === "unirse" ? undefined : { href: "/unirse", texto: "Volver a escanear el QR" },
        tono: "error",
      };
    case "baja":
      return { texto: "Tu familia ya no está en la red del colegio. Contacta con el colegio.", tono: "error" };
    case "validada":
      return contexto === "unirse" ? { texto: "Ya formas parte de la red de tu colegio.", tono: "info" } : null;
  }
}
