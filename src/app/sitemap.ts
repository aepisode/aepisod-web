import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { discover } from "@/library/discovery";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return discover((await headers()).get("host"));
}
