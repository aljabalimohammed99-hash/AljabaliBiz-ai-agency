import nodemailer from "nodemailer";
import { decryptSecret } from "@/lib/crypto";
import { getConfig, getDb } from "@/lib/db";
import { atRequestTime, bad, ok, readJson, type ProviderKey } from "@/lib/api";

const TIMEOUT = 9000;

async function testHttp(
  url: string,
  init: RequestInit,
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT) });
    return {
      ok: res.ok,
      message: res.ok
        ? `HTTP ${res.status}`
        : `HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 140)}`,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      ok: false,
      message: /fetch|network|timeout|ENOTFOUND|ECONN/i.test(msg)
        ? `تعذر الوصول إلى الخادم من بيئة التطوير: ${msg}`
        : msg,
    };
  }
}

/**
 * فحص مزود — يفضّل القيمة المرسلة الآن، وإلا المحفوظة المشفّرة.
 * الفحص لا يرسل أي رسالة (وفقاً لدليل docs/gmail.md).
 */
export async function POST(req: Request) {
  await atRequestTime();
  try {
    const body = await readJson<{ provider?: ProviderKey; value?: string }>(req);
    const provider = body.provider;
    if (!provider) return bad("provider is required");

    const db = await getDb();
    const config = await getConfig(db);
    const saved = config.providers[provider];
    const secret =
      body.value && body.value.trim()
        ? body.value.trim()
        : decryptSecret(saved ?? null) ?? "";

    if (!secret && provider !== "gmailUser") {
      return ok({ ok: false, message: "لا يوجد مفتاح محفوظ للفحص" });
    }

    switch (provider) {
      case "geminiKey": {
        const r = await testHttp(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(secret)}`,
          {},
        );
        return ok(r);
      }
      case "openaiKey": {
        const r = await testHttp("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${secret}` },
        });
        return ok(r);
      }
      case "anthropicKey": {
        const r = await testHttp("https://api.anthropic.com/v1/models", {
          headers: { "x-api-key": secret, "anthropic-version": "2023-06-01" },
        });
        return ok(r);
      }
      case "placesKey": {
        const r = await testHttp(
          `https://places.googleapis.com/v1/places:searchText`,
          {
            method: "POST",
            headers: {
              "X-Goog-Api-Key": secret,
              "X-Goog-FieldMask": "places.id",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ textQuery: "test" }),
          },
        );
        return ok(r);
      }
      case "resendKey": {
        const r = await testHttp("https://api.resend.com/keys", {
          headers: { Authorization: `Bearer ${secret}` },
        });
        return ok(r);
      }
      case "gmailAppPassword": {
        const user = config.providers.gmailUser;
        if (!user) return ok({ ok: false, message: "أدخل حساب Gmail أولاً" });
        try {
          const transport = nodemailer.createTransport({
            host: "smtp.gmail.com",
            port: 465,
            secure: true,
            auth: { user, pass: secret },
            connectionTimeout: TIMEOUT,
            greetingTimeout: TIMEOUT,
            socketTimeout: TIMEOUT,
          });
          await transport.verify();
          return ok({ ok: true, message: "SMTP verify ناجح (لم تُرسل رسالة)" });
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          return ok({ ok: false, message: msg });
        }
      }
      case "sheetsServiceAccountJson": {
        try {
          const parsed = JSON.parse(secret);
          if (!parsed.client_email || !parsed.private_key) {
            return ok({ ok: false, message: "الملف لا يحتوي client_email/private_key" });
          }
          return ok({ ok: true, message: `JSON صالح — ${parsed.client_email}` });
        } catch {
          return ok({ ok: false, message: "الملف ليس JSON صالحاً" });
        }
      }
      default:
        return ok({ ok: false, message: "فحص غير مدعوم لهذا المزود" });
    }
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}
