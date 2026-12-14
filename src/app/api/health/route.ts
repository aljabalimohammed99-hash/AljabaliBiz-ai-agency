import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  // يوقف البناء الثابت ويُبقِ المسار حيّاً عند كل طلب
  await connection();
  try {
    const db = await getDb();
    await db.execute("select 1 as ping");
    return NextResponse.json({
      ok: true,
      db: process.env.DATABASE_URL ? "postgres" : "pglite-embedded",
      time: new Date().toISOString(),
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
