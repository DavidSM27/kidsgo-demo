// Base de datos en memoria para las pruebas (misma interfaz que db.ts).
import type { DemoData } from "@/lib/types";
import type { Db, Documento } from "./db";

export interface DbFalsa extends Db {
  doc: Documento | null;
  guardados: number;
  /** Se ejecuta justo antes de cada guardado: sirve para simular que otro dispositivo guarda primero. */
  antesDeGuardar?: () => void;
}

export function dbFalsa(inicial: Documento | null = null): DbFalsa {
  const db: DbFalsa = {
    doc: inicial,
    guardados: 0,
    async leerEstado() {
      return db.doc ? structuredClone(db.doc) : null;
    },
    async versionEstado() {
      return db.doc?.version ?? null;
    },
    async guardarEstado(data: DemoData, version: number) {
      db.antesDeGuardar?.();
      if ((db.doc?.version ?? 0) !== version) return null;
      db.doc = { data: structuredClone(data), version: version + 1 };
      db.guardados++;
      return version + 1;
    },
  };
  return db;
}
