import { cuerpoJson, responder } from "@/server/http";
import { iniciarSesion } from "@/server/rutas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return responder(async () => iniciarSesion(await cuerpoJson(req), new Date()));
}
