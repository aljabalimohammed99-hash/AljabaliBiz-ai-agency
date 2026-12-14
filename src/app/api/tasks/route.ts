import { desc, eq } from "drizzle-orm";
import { clients, tasks } from "@/db/schema";
import { getDb } from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

export async function GET() {
  await atRequestTime();
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: tasks.id,
        clientId: tasks.clientId,
        type: tasks.type,
        title: tasks.title,
        brief: tasks.brief,
        status: tasks.status,
        draft: tasks.draft,
        createdAt: tasks.createdAt,
        clientName: clients.name,
        clientCompany: clients.company,
      })
      .from(tasks)
      .leftJoin(clients, eq(tasks.clientId, clients.id))
      .orderBy(desc(tasks.createdAt));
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
      title?: string;
      brief?: string;
    }>(req);
    if (!body.title?.trim()) return bad("title is required");
    const db = await getDb();
    const [row] = await db
      .insert(tasks)
      .values({
        clientId: body.clientId ?? null,
        title: body.title.trim(),
        brief: body.brief?.trim() || null,
      })
      .returning();
    await logActivity("task", `مهمة محتوى جديدة: ${row.title}`, `New content task: ${row.title}`);
    return ok(row, 201);
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
