// 다른 작업 공간의 시험 서버와 겹치면 E2E_PORT_OFFSET으로 모든 포트를 옮긴다.
const offset = Number(process.env.E2E_PORT_OFFSET ?? 0);
export const port = (base: number) => base + offset;
