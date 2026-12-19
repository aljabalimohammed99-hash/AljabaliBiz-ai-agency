import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["@electric-sql/pglite", "pg", "exceljs"],
  // السماح بأصول بيئة المعاينة الحية (Turbopack dev HMR) —
  // تُحدَّث مع كل إعادة تجهيز للبيئة + نمط عام لمضيفات e2b
  allowedDevOrigins: [
    "3000-ixc7dxaxns9bt0jp1z02u.e2b.app",
    "3000-i84ow3lambyvkfz51li5g.e2b.app",
    "*.e2b.app",
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
