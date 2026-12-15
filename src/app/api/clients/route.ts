import { after } from "next/server";
import { desc } from "drizzle-orm";
import { clients, type NewClient } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";
import { dispatchEvent } from "@/lib/webhooks";

export async function GET() {
  await atRequestTime();
  try {
    const db = await getDb();
    const rows = await db.select().from(clients).orderBy(desc(clients.createdAt));
    return ok(rows);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function POST(req: Request) {
  await atRequestTime();
  try {
    const body = await readJson<Partial<NewClient>>(req);
    const name = (body.name ?? "").toString().trim();
    if (!name) return bad("name is required");

    const db = await getDb();
    const [row] = await db
      .insert(clients)
      .values({
        name,
        company: body.company ?? null,
        phone: body.phone ?? null,
        email: body.email ?? null,
        country: body.country ?? null,
        city: body.city ?? null,
        category: body.category ?? null,
        site: body.site ?? null,
        score: body.score ?? 0,
        weaknesses: body.weaknesses ?? [],
        suggestedServices: body.suggestedServices ?? [],
        status: body.status ?? "new",
        notes: body.notes ?? null,
        source: body.source ?? "manual",
      })
      .returning();

    await logActivity("client", `تمت إضافة عميل: ${name}`, `Client added: ${name}`);
    after(() =>
      dispatchEvent("lead.created", {
        id: row.id,
        name: row.name,
        company: row.company,
        email: row.email,
        phone: row.phone,
        country: row.country,
        source: row.source,
      }),
    );
    return ok(row, 201);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
