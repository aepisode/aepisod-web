import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  devIndicators: false,
  // 개발 서버 시험만 정식 주소로 가로채 연다. 운영 빌드에는 영향이 없다.
  allowedDevOrigins: process.env.AEPISOD_E2E === "1" ? ["aepisod.com"] : [],
  poweredByHeader: false,
  logging: false,
  serverExternalPackages: ["@electric-sql/pglite", "sharp"],
  outputFileTracingExcludes: { "/*": [".local/**/*"] },
  outputFileTracingIncludes: {
    "/*": ["src/server/supabase-prod-ca-2021.crt"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value:
              "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      ...["/", "/privacy"].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
      ...[
        "/product/storybook/:path*",
        "/admin/:path*",
        "/product/:slug/start",
        "/result/:path*",
        "/share/:path*",
        "/return/:path*",
        "/legal/:path*",
        "/api/:path*",
        "/find",
      ].map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      })),
    ];
  },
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
