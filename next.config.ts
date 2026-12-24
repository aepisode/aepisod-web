import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental:
    process.env.NODE_ENV === "development" &&
    process.env.AEPISOD_STORYBOOK_DEMO === "1"
      ? { serverActions: { bodySizeLimit: "6mb" } }
      : {},
  devIndicators: false,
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
      {
        source: "/",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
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
