import type { Metadata } from "next";
import { I18nProvider } from "@/i18n/provider";
import { ToastProvider } from "@/components/ui";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AljabaliBiz AI Agency — منصة إدارة الوكالة",
    template: "%s · AljabaliBiz",
  },
  description:
    "منصة الجبالي بز للذكاء الاصطناعي: CRM، استكشاف العملاء، الموافقات، روبوتات المحادثة، وتكاملات الويب هوك — bilingual AR/EN.",
  icons: { icon: "/logo.png" },
};

/** تثبيت اتجاه اللغة قبل أول رسم — يمنع وميض RTL/LTR */
const antiFlash = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)ab_lang=(ar|en)\\b/);var l=m&&m[1]==='en'?'en':'ar';document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: antiFlash }} />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-800 antialiased">
        <I18nProvider>
          <ToastProvider>
            <Shell>{children}</Shell>
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
