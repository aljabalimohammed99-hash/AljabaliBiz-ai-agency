import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["@electric-sql/pglite", "pg", "exceljs"],
  // السماح بأصل بيئة المعاينة الحية (Turbopack dev HMR)
  allowedDevOrigins: ["3000-ixc7dxaxns9bt0jp1z02u.e2b.app"],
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
