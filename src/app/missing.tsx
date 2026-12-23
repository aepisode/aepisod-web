import { productsOpen } from "@/server/release";
import { Notice } from "@/blocks/common";
export default function Missing() {
  if (!productsOpen)
    return (
      <main className="page">
        <h1 className="title mt-12">이 페이지를 찾을 수 없어요</h1>
      </main>
    );
  return (
    <Notice title="이 페이지를 찾을 수 없어요">
      <p className="mt-3">
        주소를 확인해 주세요. 공유가 끝난 글은 열리지 않아요.
      </p>
    </Notice>
  );
}
