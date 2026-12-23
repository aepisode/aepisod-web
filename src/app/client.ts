export async function post<T = void>(
  body: Record<string, unknown>,
): Promise<T> {
  const response = await fetch("/api/flow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  }).catch(() => null);
  if (!response) throw new Error("연결을 확인하고 다시 시도해 주세요.");
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.message ?? "처리하지 못했어요. 다시 시도해 주세요.");
  return data;
}
