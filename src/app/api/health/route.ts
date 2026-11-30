import { ok, serverErr } from "@/lib/api-envelope";

export async function GET() {
  try {
    return ok({ connected: true, timestamp: new Date().toISOString() });
  } catch (e) {
    return serverErr(e);
  }
}
