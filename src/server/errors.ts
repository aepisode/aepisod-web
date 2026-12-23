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
  if (process.env.NODE_ENV === "production")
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
