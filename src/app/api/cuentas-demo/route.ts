import { responder } from "@/server/http";
import { cuentasDeLaDemo } from "@/server/rutas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return responder(() => cuentasDeLaDemo(new Date()));
}
