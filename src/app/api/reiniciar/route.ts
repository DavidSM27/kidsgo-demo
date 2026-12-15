import { cuerpoJson, responder } from "@/server/http";
import { reiniciar } from "@/server/rutas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return responder(async () => reiniciar(await cuerpoJson(req)));
}
