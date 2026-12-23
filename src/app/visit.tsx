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
