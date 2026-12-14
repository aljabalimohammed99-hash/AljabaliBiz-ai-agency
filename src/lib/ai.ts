import { decryptSecret } from "@/lib/crypto";
import { getConfig, getDb } from "@/lib/db";

export const AI_KEY_REQUIRED = "AI_PROVIDER_KEY_REQUIRED";

/**
 * توليد مسودة محتوى عبر Gemini (أو OpenAI كخطة ب).
 * يعيد { draft } أو { error: AI_KEY_REQUIRED } أو { error: GENERATION_FAILED }.
 */
export async function generateDraft(
  title: string,
  brief: string,
): Promise<{ draft?: string; error?: string }> {
  const db = await getDb();
  const config = await getConfig(db);
  const gemini = decryptSecret(config.providers.geminiKey);
  const openai = decryptSecret(config.providers.openaiKey);

  const prompt = `اكتب مسودة منشور تسويقي قصير بالعربية الفصحى البسيطة.
العنوان: ${title}
التعليمات: ${brief || "أسلوب احترافي وجذاب مع دعوة لاتخاذ إجراء."}
الحد: 120 كلمة كحد أقصى. أخرج نص المنشور فقط بدون عناوين.`;

  if (gemini) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(gemini)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(30000),
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        },
      );
      if (res.ok) {
        const data = await res.json();
        const draft = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (draft) return { draft: String(draft).trim() };
      }
    } catch {
      /* يسقط إلى OpenAI */
    }
  }

  if (openai) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openai}`,
        },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 400,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const draft = data?.choices?.[0]?.message?.content;
        if (draft) return { draft: String(draft).trim() };
      }
    } catch {
      /* يكمل */
    }
  }

  return { error: gemini || openai ? "GENERATION_FAILED" : AI_KEY_REQUIRED };
}
