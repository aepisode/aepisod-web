export type Search = Record<string, string | string[] | undefined>;
export function campaign(params: Search) {
  const source: Record<string, string> = {};
  for (const key of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
  ]) {
    const value = params[key];
    if (typeof value === "string" && /^[\p{L}\p{N}._ -]{1,80}$/u.test(value))
      source[key] = value;
  }
  return source;
}
export function suffix(values: Record<string, string>) {
  const query = new URLSearchParams(values).toString();
  return query ? "?" + query : "";
}
