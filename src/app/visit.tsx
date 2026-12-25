import "server-only";
import { connection } from "next/server";
import { publicOrigin } from "@/server/release";
import { measurable } from "./measurement-paths";
import { MeasureVisit } from "./measure-visit";

// 호출 지점은 준비 중, 목록, 그리고 sale()이 확인한 정식 판매 주소뿐이다.
export async function Visit({ path }: { path: string }) {
  await connection();
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.VERCEL_ENV !== "production" ||
    !measurable(path)
  )
    return null;
  return <MeasureVisit url={publicOrigin + path} />;
}

// 동화 시작 화면 주소. 운영과 요청을 가로채는 시험 서버에서만 넘기고,
// 브라우저가 정식 주소인지 다시 확인한다.
export function startVisit(path: string) {
  const on =
    (process.env.NODE_ENV === "production" &&
      process.env.VERCEL_ENV === "production") ||
    process.env.AEPISOD_E2E === "1";
  return on ? publicOrigin + path : undefined;
}
