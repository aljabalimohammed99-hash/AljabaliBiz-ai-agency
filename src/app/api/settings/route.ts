import { maskSecret } from "@/lib/crypto";
import {
  encryptProviderFields,
  getConfig,
  getDb,
  saveConfig,
  type PlatformConfig,
} from "@/lib/db";
import { atRequestTime, bad, logActivity, ok, readJson } from "@/lib/api";

export async function GET() {
  await atRequestTime();
  try {
    const db = await getDb();
    const config = await getConfig(db);

    // كشف القيم المشفّرة بشكل مقنّع فقط — لا تُرسل القيمة الخام أبداً
    const masked: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(config.providers)) {
      masked[k] = maskSecret(v as string);
    }

    return ok({
      profile: config.profile,
      providers: masked,
      prospecting: config.prospecting,
      lang: config.lang,
      system: {
        dbType: process.env.DATABASE_URL ? "postgres" : "pglite",
        encryptionConfigured: Boolean(process.env.ENCRYPTION_KEY),
        cronConfigured: Boolean(process.env.CRON_SECRET),
        hasGeminiEnv: Boolean(process.env.GEMINI_API_KEY),
        node: process.version,
      },
    });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function PUT(req: Request) {
  await atRequestTime();
  try {
    const body = await readJson<{
      profile?: Partial<PlatformConfig["profile"]>;
      providers?: Partial<PlatformConfig["providers"]>;
      prospecting?: Partial<PlatformConfig["prospecting"]>;
      lang?: string;
    }>(req);

    const db = await getDb();
    const patch: Partial<PlatformConfig> = {};
    if (body.profile) patch.profile = body.profile as PlatformConfig["profile"];
    if (body.prospecting) {
      patch.prospecting = body.prospecting as PlatformConfig["prospecting"];
    }
    if (body.lang === "ar" || body.lang === "en") patch.lang = body.lang;
    if (body.providers) {
      // دمج مع المحفوظ أولاً حتى تُترك الحقول الفارغة على قيمها القديمة
      const current = await getConfig(db);
      const merged: PlatformConfig["providers"] = {
        ...current.providers,
        ...body.providers,
      };
      patch.providers = encryptProviderFields(merged);
    }

    await saveConfig(db, patch);
    await logActivity(
      "settings",
      "تم تحديث إعدادات المنصة",
      "Platform settings updated",
    );
    return ok({ ok: true });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
