import { NextResponse, type NextRequest } from "next/server";
import { expired, publication, entryPath } from "./library/publication";

export const config = {
  matcher: ["/print/:path*", "/guide/:path*", "/library/:path*"],
};

const noIndex = { "X-Robots-Tag": "noindex, nofollow" };
const closedPath = entryPath + "/closed";
function unavailable() {
  return new NextResponse(null, {
    status: 404,
    headers: { ...noIndex, "Cache-Control": "no-store" },
  });
}

export function proxy(request: NextRequest) {
  const { visible, indexed } = publication(request.headers.get("host"));
  if (!visible) return unavailable();
  const path = request.nextUrl.pathname;
  const assets = path.startsWith("/library/");
  const ended = expired(path);
  // 로컬 서버가 127.0.0.1을 localhost로 바꾸면 내부 요청도 프록시를 다시 거친다.
  const notice =
    path === closedPath &&
    expired(entryPath) &&
    request.headers.has("x-entry-notice");
  if (!assets && !notice && !/^\/(print|guide)(\/[a-z0-9-]+)?$/.test(path))
    return unavailable();
  if (ended) {
    const headers = new Headers(request.headers);
    headers.set("x-entry-notice", "1");
    return NextResponse.rewrite(new URL(closedPath, request.url), {
      request: { headers },
      headers: { ...noIndex, "Cache-Control": "private, no-store" },
    });
  }
  const response = NextResponse.next();
  if (!indexed || notice || assets)
    response.headers.set("X-Robots-Tag", noIndex["X-Robots-Tag"]);
  if (path === entryPath || notice)
    response.headers.set("Cache-Control", "private, no-store");
  return response;
}
