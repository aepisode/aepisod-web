import "server-only";

export const entryPath = "/guide/school-entry-age";

// 정적 HTML의 빌드 시각과 관계없이 한국 시각 자정에 적용한다.
export function expired(path: string, now = Date.now()) {
  return path === entryPath && now >= Date.parse("2027-01-01T00:00:00+09:00");
}

export function publication(host: string | null) {
  const enabled = process.env.AEPISOD_SEARCH_OPEN === "1";
  const local =
    !process.env.VERCEL &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "");
  return {
    visible: enabled || local,
    indexed: enabled && host === "aepisod.com",
  };
}
