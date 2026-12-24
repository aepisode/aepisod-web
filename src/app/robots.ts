import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { publication } from "@/library/publication";
import { publicOrigin } from "@/server/release";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { indexed } = publication((await headers()).get("host"));
  return {
    rules: [
      { userAgent: ["Googlebot", "Bingbot", "Yeti"], allow: "/" },
      {
        userAgent: [
          "*",
          "OAI-SearchBot",
          "ChatGPT-User",
          "Claude-SearchBot",
          "Claude-User",
          "PerplexityBot",
          "Perplexity-User",
          "Amazonbot",
        ],
        allow: "/",
        disallow: ["/_next/static/", "/_next/image/"],
      },
      {
        userAgent: [
          "GPTBot",
          "ClaudeBot",
          "Google-Extended",
          "CCBot",
          "Bytespider",
          "Meta-ExternalAgent",
          "Applebot-Extended",
          "Diffbot",
        ],
        disallow: "/",
      },
    ],
    sitemap: indexed ? publicOrigin + "/sitemap.xml" : undefined,
  };
}
