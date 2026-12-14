import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

/**
 * تشفير مفاتيح المزودات (Gemini / OpenAI / Claude / Gmail / Places ...)
 * AES-256-GCM — نفس نموذج المنصة الأصلي.
 * المفتاح مشتق من ENCRYPTION_KEY أو DATABASE_URL (لا تغيّره بعد حفظ المفاتيح).
 */
const ALGO = "aes-256-gcm";

function getKey(): Buffer {
  const src =
    process.env.ENCRYPTION_KEY ||
    process.env.DATABASE_URL ||
    "aljabalibiz-dev-encryption-key";
  return createHash("sha256").update(src).digest();
}

export function encryptSecret(plain: string): string {
  if (!plain) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    enc.toString("base64url"),
  ].join(".");
}

/** يعيد null عند فشل فك التشفير (مثلاً بعد تغيير ENCRYPTION_KEY) — لا يُسقط القيمة المشفّرة. */
export function decryptSecret(token?: string | null): string | null {
  if (!token) return null;
  if (!token.startsWith("v1.")) return token; // قيمة بيئة غير مشفّرة
  try {
    const [, ivB64, tagB64, dataB64] = token.split(".");
    const decipher = createDecipheriv(ALGO, getKey(), Buffer.from(ivB64!, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64!, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64!, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

export function maskSecret(token?: string | null): string | null {
  if (!token) return null;
  const plain = decryptSecret(token);
  if (plain === null) return "__DECRYPT_FAILED__";
  if (plain.length <= 4) return "••••";
  return `${plain.slice(0, 3)}••••${plain.slice(-4)}`;
}

export function randomToken(prefix = ""): string {
  return `${prefix}${randomBytes(18).toString("base64url")}`;
}

export function hmacSha256Hex(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
