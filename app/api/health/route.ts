import { getDataSource } from "@/lib/db/data-source";

// GET /api/health -> is the app up and can it reach the database?
// Public, so it says nothing more than "ok" (no database time, region or
// timings: those help an attacker more than they help you).
export async function GET() {
  try {
    const db = await getDataSource();
    await db.query("SELECT 1");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
