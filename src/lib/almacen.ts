import type { StateStorage } from "zustand/middleware";

/** Envuelve un storage: si lo guardado no es JSON válido (o el acceso falla), devuelve null y se usa el seed. */
export function almacenSeguro(base: () => Pick<Storage, "getItem" | "setItem" | "removeItem">): StateStorage {
  return {
    getItem: (k) => {
      try {
        const raw = base().getItem(k);
        if (raw === null) return null;
        JSON.parse(raw);
        return raw;
      } catch {
        return null;
      }
    },
    setItem: (k, v) => {
      try {
        base().setItem(k, v);
      } catch {}
    },
    removeItem: (k) => {
      try {
        base().removeItem(k);
      } catch {}
    },
  };
}

type Base = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Los datos de la demo van en `local` (compartidos entre pestañas) y el `usuarioId`, en `sesion` (uno por pestaña).
 * Un `usuarioId` que haya quedado en `local` de versiones anteriores se ignora.
 */
export function almacenPorPestana(local: Base, sesion: Base): StateStorage {
  const datos = almacenSeguro(local);
  const claveSesion = (k: string) => `${k}:usuario`;
  return {
    getItem: (k) => {
      const raw = datos.getItem(k) as string | null; // el envoltorio base es síncrono
      if (raw === null) return null;
      try {
        const v = JSON.parse(raw);
        if (!v || typeof v !== "object" || !v.state || typeof v.state !== "object") return raw;
        const { usuarioId: _viejo, ...state } = v.state; // eslint-disable-line @typescript-eslint/no-unused-vars
        let usuarioId: string | null = null;
        try {
          usuarioId = sesion().getItem(claveSesion(k));
        } catch {}
        return JSON.stringify({ ...v, state: { ...state, usuarioId } });
      } catch {
        return null;
      }
    },
    setItem: (k, valor) => {
      let resto = valor;
      try {
        const v = JSON.parse(valor);
        if (v?.state && typeof v.state === "object") {
          const { usuarioId, ...state } = v.state;
          resto = JSON.stringify({ ...v, state });
          try {
            if (typeof usuarioId === "string") sesion().setItem(claveSesion(k), usuarioId);
            else sesion().removeItem(claveSesion(k));
          } catch {}
        }
      } catch {}
      datos.setItem(k, resto);
    },
    removeItem: (k) => {
      datos.removeItem(k);
      try {
        sesion().removeItem(claveSesion(k));
      } catch {}
    },
  };
}
