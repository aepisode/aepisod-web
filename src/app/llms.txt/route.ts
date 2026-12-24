import { publicOrigin } from "@/server/release";
import { collections } from "@/library/catalog";
import { publication } from "@/library/publication";
export function GET(request: Request) {
  const { indexed } = publication(request.headers.get("host"));
  const text = indexed
    ? `# 애피소드

> 4~7세 아이를 키우는 보호자를 위한 도안과 육아 글

- [${collections.print.label}](${publicOrigin}/print) ${collections.print.description}
- [${collections.guide.label}](${publicOrigin}/guide) ${collections.guide.description}
`
    : "";
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
