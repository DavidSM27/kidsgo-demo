import { describe, expect, it } from "vitest";
import { crearSeed } from "@/data/seed";
import { emailRegistrado, familiasVisibles, familiasDelColegio, gruposVisibles, estaVerificada, solicitudesPendientes } from "./acceso";

const data = crearSeed();
const colegioDe = (usuarioId: string) => data.usuarios.find((u) => u.id === usuarioId)!.colegioId;

describe("familiasVisibles", () => {
  it("una familia validada solo ve validadas de su colegio, sin ella misma", () => {
    const vistas = familiasVisibles(data, "usr-fam-1-1");
    expect(vistas.length).toBeGreaterThan(0);
    for (const f of vistas) {
      expect(f.colegioId).toBe(colegioDe("usr-fam-1-1"));
      expect(f.estado).toBe("validada");
      expect(f.id).not.toBe("fam-1-1");
    }
  });
  it("una familia pendiente no ve a nadie", () => {
    expect(familiasVisibles(data, "usr-fam-1-14")).toEqual([]);
  });
  it("el admin ve todas las de su colegio, incluidas pendientes, y ninguna de otro", () => {
    const vistas = familiasVisibles(data, "usr-admin-2");
    expect(vistas).toHaveLength(15);
    expect(vistas.every((f) => f.colegioId === colegioDe("usr-admin-2"))).toBe(true);
    expect(vistas.some((f) => f.estado === "pendiente")).toBe(true);
  });
  it("el admin no ve a las 'sin_solicitud'", () => {
    expect(data.familias.find((f) => f.id === "fam-1-16")!.estado).toBe("sin_solicitud");
    expect(familiasVisibles(data, "usr-admin-1").some((f) => f.id === "fam-1-16")).toBe(false);
  });
  it("sin_solicitud no ve a nadie", () => {
    expect(familiasVisibles(data, "usr-fam-1-16")).toEqual([]);
  });
  it("sin sesión o usuario inexistente no ve nada", () => {
    expect(familiasVisibles(data, null)).toEqual([]);
    expect(familiasVisibles(data, "no-existe")).toEqual([]);
  });
});

describe("familias de baja o rechazadas", () => {
  for (const estado of ["baja", "rechazada"] as const) {
    it(`${estado}: no ve a nadie y los demás no la ven`, () => {
      const d = crearSeed();
      d.familias.find((f) => f.id === "fam-1-2")!.estado = estado;
      expect(familiasVisibles(d, "usr-fam-1-2")).toEqual([]);
      expect(familiasVisibles(d, "usr-fam-1-1").some((f) => f.id === "fam-1-2")).toBe(false);
    });
  }
});

describe("estaVerificada", () => {
  it("el vehículo solo cuenta si tiene coche", () => {
    const f = structuredClone(crearSeed().familias[0]);
    f.verificaciones = { identidad: "verificado", certificado: "verificado", vehiculo: "no_enviado" };
    f.coche.tiene = false;
    expect(estaVerificada(f)).toBe(true);
    f.coche.tiene = true;
    expect(estaVerificada(f)).toBe(false);
  });
});

describe("gruposVisibles", () => {
  it("quita de familiaIds a las que no están validadas", () => {
    const d = crearSeed();
    d.familias.find((f) => f.id === "fam-1-2")!.estado = "baja";
    d.grupos[0].puntos.push({ id: "libre", nombre: "Parada libre", ubicacion: d.grupos[0].puntos[0].ubicacion });
    for (const u of ["usr-fam-1-1", "usr-admin-1"]) {
      const ids = gruposVisibles(d, u).flatMap((g) => g.familiaIds);
      expect(ids).not.toContain("fam-1-2");
      expect(ids).toContain("fam-1-1");
    }
  });
  it("una familia validada solo ve sus grupos", () => {
    const g = gruposVisibles(data, "usr-fam-1-1");
    expect(g.length).toBeGreaterThan(0);
    expect(g.every((x) => x.familiaIds.includes("fam-1-1"))).toBe(true);
  });
  it("una familia validada de otro colegio solo ve grupos de su colegio", () => {
    const g = gruposVisibles(data, "usr-fam-2-1");
    expect(g.length).toBeGreaterThan(0);
    expect(g.every((x) => x.colegioId === colegioDe("usr-fam-2-1"))).toBe(true);
  });
  it("no muestra puntos de familias que no están validadas", () => {
    const d = crearSeed();
    d.familias.find((f) => f.id === "fam-1-2")!.estado = "baja";
    d.grupos[0].puntos.push({ id: "libre", nombre: "Parada libre", ubicacion: d.grupos[0].puntos[0].ubicacion });
    for (const u of ["usr-fam-1-1", "usr-admin-1"]) {
      const puntos = gruposVisibles(d, u).flatMap((g) => g.puntos);
      expect(puntos.some((p) => p.familiaId === "fam-1-2")).toBe(false);
      expect(puntos.some((p) => p.familiaId === "fam-1-1")).toBe(true);
      expect(puntos.some((p) => !p.familiaId)).toBe(true); // los puntos sin familia se conservan
    }
  });
  it("pendiente, null e inexistente ven []", () => {
    expect(gruposVisibles(data, "usr-fam-1-14")).toEqual([]);
    expect(gruposVisibles(data, null)).toEqual([]);
    expect(gruposVisibles(data, "no-existe")).toEqual([]);
  });
  it("el admin ve los grupos de su colegio solamente", () => {
    expect(gruposVisibles(data, "usr-admin-1")).toHaveLength(3);
    expect(gruposVisibles(data, "usr-admin-2")).toHaveLength(1);
    expect(gruposVisibles(data, "usr-admin-3")).toHaveLength(0);
  });
});

describe("selectores del panel", () => {
  it("solicitudes y familias del colegio, solo para el admin", () => {
    expect(solicitudesPendientes(data, "usr-admin-1").map((f) => f.id)).toEqual(["fam-1-14", "fam-1-15"]);
    expect(familiasDelColegio(data, "usr-admin-1")).toHaveLength(13);
    expect(familiasDelColegio(data, "usr-admin-1").every((f) => f.estado === "validada")).toBe(true);
    for (const u of ["usr-fam-1-1", "usr-fam-1-14", null, "no-existe"]) {
      expect(solicitudesPendientes(data, u)).toEqual([]);
      expect(familiasDelColegio(data, u)).toEqual([]);
    }
  });
});

describe("emailRegistrado", () => {
  it("ignora mayúsculas y espacios", () => {
    const email = data.usuarios[0].email;
    expect(emailRegistrado(data, `  ${email.toUpperCase()} `)).toBe(true);
    expect(emailRegistrado(data, "nadie@ejemplo.com")).toBe(false);
  });
});
