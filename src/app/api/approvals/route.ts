import { desc } from "drizzle-orm";
import { approvals, clients } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, ok, readJson } from "@/lib/api";

export async function GET() {
  await atRequestTime();
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: approvals.id,
        clientId: approvals.clientId,
        channel: approvals.channel,
        subject: approvals.subject,
        body: approvals.body,
        status: approvals.status,
        createdAt: approvals.createdAt,
        decidedAt: approvals.decidedAt,
        clientName: clients.name,
        clientEmail: clients.email,
        clientPhone: clients.phone,
      })
      .from(approvals)
      .leftJoin(clients, eq(approvals.clientId, clients.id))
      .orderBy(desc(approvals.createdAt));
    return ok(rows);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function POST(req: Request) {
  await atRequestTime();
  try {
    const body = await readJson<{
      clientId?: number;
      channel?: string;
      subject?: string;
      body?: string;
    }>(req);
    if (!body.body?.trim()) return bad("body is required");
    const db = await getDb();
    const [row] = await db
      .insert(approvals)
      .values({
        clientId: body.clientId ?? null,
        channel: body.channel ?? "email",
        subject: body.subject ?? null,
        body: body.body.trim(),
      })
      .returning();
    return ok(row, 201);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
