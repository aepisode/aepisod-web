import "server-only";
import { publicOrigin } from "@/server/release";
import { articles, articlePath, collectionDate, modified } from "./catalog";
import { expired, publication } from "./publication";

export function discover(host: string | null, now = Date.now()) {
  if (!publication(host).indexed) return [];
  return [
    { url: publicOrigin + "/print", lastModified: collectionDate("print") },
    { url: publicOrigin + "/guide", lastModified: collectionDate("guide") },
    ...articles
      .filter((a) => !expired(articlePath(a), now))
      .map((a) => ({
        url: publicOrigin + articlePath(a),
        lastModified: modified(a),
      })),
  ];
}
