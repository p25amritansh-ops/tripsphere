import { sql } from "drizzle-orm";
import { getDb } from "@/server/db";
export async function GET() {
  try { await (await getDb()).execute(sql`select 1`); return Response.json({ ok: true }); } catch (e) { console.error("[health]", e); return Response.json({ ok: false }, { status: 503 }); }
}
