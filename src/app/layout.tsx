import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/i18n/provider";
import { ToastProvider } from "@/components/ui";
import { Shell } from "@/components/shell";
import { PwaRegister, InstallPwaButton } from "@/components/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AljabaliBiz AI Agency — منصة إدارة الوكالة",
    template: "%s · AljabaliBiz",
  },
  description:
    "منصة الجبالي بز للذكاء الاصطناعي: CRM، استكشاف العملاء، الموافقات، روبوتات المحادثة، وتكاملات الويب هوك — bilingual AR/EN.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/logo.png", sizes: "any", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "AljabaliBiz",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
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
            <InstallPwaButton />
          </ToastProvider>
        </I18nProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
