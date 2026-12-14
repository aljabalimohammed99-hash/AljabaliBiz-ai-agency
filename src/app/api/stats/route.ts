import { connection } from "next/server";
import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { activities, approvals, bots, clients, tasks } from "@/db/schema";
import { getConfig, getDb } from "@/lib/db";

export async function GET() {
  await connection();
  try {
    const db = await getDb();
    const config = await getConfig(db);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [clientStats, byCountryRows, avgRow, bandRows, pendingApprovals, pendingTasks, draftedTasks, liveBots, recentActivities] =
      await Promise.all([
        db
          .select({
            total: sql<number>`count(*)::int`,
            newToday: sql<number>`count(*) filter (where ${clients.createdAt} >= ${todayStart})::int`,
          })
          .from(clients),
        db
          .select({ code: clients.country, value: sql<number>`count(*)::int` })
          .from(clients)
          .groupBy(clients.country)
          .orderBy(sql`count(*) desc`)
          .limit(7),
        db.select({ avg: sql<number>`coalesce(avg(${clients.score}),0)` }).from(clients),
        db
          .select({
            weak: sql<number>`count(*) filter (where ${clients.score} < 50)::int`,
            mid: sql<number>`count(*) filter (where ${clients.score} >= 50 and ${clients.score} < 75)::int`,
            strong: sql<number>`count(*) filter (where ${clients.score} >= 75)::int`,
          })
          .from(clients),
        db
          .select({ id: approvals.id, subject: approvals.subject, channel: approvals.channel, createdAt: approvals.createdAt, clientName: clients.name })
          .from(approvals)
          .leftJoin(clients, eq(approvals.clientId, clients.id))
          .where(eq(approvals.status, "pending"))
          .orderBy(desc(approvals.createdAt))
          .limit(5),
        db.select({ id: tasks.id }).from(tasks).where(eq(tasks.status, "pending")),
        db.select({ id: tasks.id }).from(tasks).where(eq(tasks.status, "drafted")),
        db.select({ id: bots.id }).from(bots).where(eq(bots.status, "live")),
        db.select().from(activities).orderBy(desc(activities.at)).limit(8),
      ]);

    // عملاء اليوم (مصدر الاستكشاف/الويب هوك) — تقدير: المضافون اليوم
    const configTarget = config.prospecting.dailyTarget;

    return NextResponse.json({
      clients: {
        total: clientStats[0]?.total ?? 0,
        newToday: clientStats[0]?.newToday ?? 0,
        byCountry: byCountryRows
          .filter((r) => r.code)
          .map((r) => ({ code: r.code as string, value: r.value })),
        avgScore: Math.round(Number(avgRow[0]?.avg ?? 0)),
        scoreBands: {
          weak: bandRows[0]?.weak ?? 0,
          mid: bandRows[0]?.mid ?? 0,
          strong: bandRows[0]?.strong ?? 0,
        },
      },
      approvals: { pending: pendingApprovals.length, recent: pendingApprovals },
      tasks: { pending: pendingTasks.length, drafted: draftedTasks.length },
      bots: { live: liveBots.length },
      prospecting: { target: configTarget, newToday: clientStats[0]?.newToday ?? 0 },
      activities: recentActivities,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
