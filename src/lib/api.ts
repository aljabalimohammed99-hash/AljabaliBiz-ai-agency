import { connection } from "next/server";
import { NextResponse } from "next/server";
import { activities } from "@/db/schema";
import { getDb, type PlatformConfig } from "@/lib/db";

/** يوقف البناء الثابت — كل مسار بيانات يعمل عند الطلب فقط */
export async function atRequestTime(): Promise<void> {
  await connection();
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function bad(error: string, status = 400): NextResponse {
  return NextResponse.json({ error }, { status });
}

export async function readJson<T extends object>(req: Request): Promise<T> {
  try {
    const body = await req.json();
    return (body ?? {}) as T;
  } catch {
    return {} as T;
  }
}

/** تسجيل نشاط ثنائي اللغة في سجل المنصة */
export async function logActivity(
  type: string,
  textAr: string,
  textEn: string,
): Promise<void> {
  try {
    const db = await getDb();
    await db.insert(activities).values({ type, textAr, textEn });
  } catch {
    /* سجل النشاط لا يوقف العملية الأساسية */
  }
}

export type ProviderKey = keyof PlatformConfig["providers"];
