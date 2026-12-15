// Avisos del navegador (opcionales). La preferencia va aparte del almacén de la demo; los avisos dentro de la app no dependen de ella.
const clave = (usuarioId: string) => `kidsgo-notificaciones:${usuarioId}`; // la preferencia es de cada usuario

export type PermisoNotificaciones = NotificationPermission | "no_disponible";

export const permisoNotificaciones = (): PermisoNotificaciones => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "no_disponible");

export function preferenciaNotificaciones(usuarioId: string): boolean {
  try {
    return localStorage.getItem(clave(usuarioId)) === "1";
  } catch {
    return false;
  }
}

export function guardarPreferenciaNotificaciones(usuarioId: string, activa: boolean) {
  try {
    if (activa) localStorage.setItem(clave(usuarioId), "1");
    else localStorage.removeItem(clave(usuarioId));
  } catch {}
}

/** Pide permiso al navegador y, si lo da, activa la preferencia. Devuelve el permiso resultante. */
export async function activarNotificaciones(usuarioId: string): Promise<PermisoNotificaciones> {
  if (permisoNotificaciones() === "no_disponible") return "no_disponible";
  try {
    const p = await Notification.requestPermission();
    guardarPreferenciaNotificaciones(usuarioId, p === "granted");
    return p;
  } catch {
    return permisoNotificaciones();
  }
}

/** `tag` evita que la misma notificación salga dos veces si hay varias pestañas abiertas. */
export function lanzarNotificacion(usuarioId: string, body: string, tag: string) {
  try {
    if (permisoNotificaciones() === "granted" && preferenciaNotificaciones(usuarioId)) new Notification("KidsGo", { body, tag });
  } catch {}
}
