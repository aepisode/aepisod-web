import "server-only";
export class FlowError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function assertLocal() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.AEPISOD_DB === "remote"
  )
    throw new FlowError(404, "NOT_FOUND", "이 주소를 찾을 수 없어요.");
}
export function uuid(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  ) {
    throw new FlowError(404, "NOT_FOUND", "이 주소를 찾을 수 없어요.");
  }
  return value;
}

export const missing = () =>
  new FlowError(404, "NOT_FOUND", "결과를 만든 브라우저에서 열어 주세요.");
export const invalid = () =>
  new FlowError(400, "INVALID", "답을 다시 확인해 주세요.");
