import nodemailer from "nodemailer";
import { decryptSecret } from "@/lib/crypto";
import { getConfig, getDb } from "@/lib/db";

export interface SendResult {
  attempted: boolean;
  sent: boolean;
  provider?: "resend" | "gmail-smtp";
  message: string;
}

/**
 * إرسال بريد حقيقي لرسالة معتمدة — حسب docs/gmail.md:
 * Resend (HTTPS) أولاً عند توفره، وإلا Gmail SMTP (465/587).
 * بدون إعداد → attempted=false (تُسجَّل الرسالة كإرسال يدوي).
 * فشل الإرسال → sent=false ولا يُغيَّر حالة الاعتماد.
 */
export async function sendApprovalEmail(opts: {
  to: string;
  subject: string;
  body: string;
}): Promise<SendResult> {
  const db = await getDb();
  const config = await getConfig(db);
  const resendKey = decryptSecret(config.providers.resendKey);
  const gmailUser = config.providers.gmailUser;
  const gmailPass = decryptSecret(config.providers.gmailAppPassword);

  if (!opts.to) {
    return { attempted: false, sent: false, message: "NO_RECIPIENT" };
  }

  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          from: config.providers.resendFrom || "AljabaliBiz <onboarding@resend.dev>",
          to: [opts.to],
          subject: opts.subject,
          text: opts.body,
        }),
      });
      if (res.ok) {
        return { attempted: true, sent: true, provider: "resend", message: "OK" };
      }
      const err = await res.text().catch(() => "");
      return {
        attempted: true,
        sent: false,
        provider: "resend",
        message: `RESEND_HTTP_${res.status}: ${err.slice(0, 160)}`,
      };
    } catch (e) {
      return {
        attempted: true,
        sent: false,
        provider: "resend",
        message: `RESEND_NETWORK: ${e instanceof Error ? e.message : String(e)}`,
      };
    }
  }

  if (gmailUser && gmailPass) {
    try {
      const transport = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: gmailUser, pass: gmailPass },
        connectionTimeout: 15000,
        socketTimeout: 20000,
      });
      const info = await transport.sendMail({
        from: `"AljabaliBiz" <${gmailUser}>`,
        to: opts.to,
        subject: opts.subject,
        text: opts.body,
      });
      return {
        attempted: true,
        sent: true,
        provider: "gmail-smtp",
        message: info.messageId ?? "OK",
      };
    } catch (e) {
      return {
        attempted: true,
        sent: false,
        provider: "gmail-smtp",
        message: `SMTP: ${e instanceof Error ? e.message : String(e)}`,
      };
    }
  }

  return { attempted: false, sent: false, message: "NO_MAIL_CONFIGURED" };
}
