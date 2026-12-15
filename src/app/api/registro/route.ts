import { cuerpoJson, responder } from "@/server/http";
import { registrar } from "@/server/rutas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return responder(async () => registrar(await cuerpoJson(req), new Date()));
}
