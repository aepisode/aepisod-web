type Result<T> = { ok: true; data: T } | { ok: false; message: string };

export async function unwrap<T>(request: Promise<Result<T>>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      request.catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 20000);
      }),
    ]);
    if (!result) throw new Error("연결을 확인하고 다시 시도해 주세요.");
    if (!result.ok) throw new Error(result.message);
    return result.data;
  } finally {
    clearTimeout(timer);
  }
}
