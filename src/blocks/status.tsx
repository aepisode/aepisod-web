import Link from "next/link";
import { Notice } from "./common";
export function Unavailable({ expired = false }: { expired?: boolean }) {
  return expired ? (
    <Notice title="보관 기간이 지난 이야기예요">
      <p className="mt-4">적어 주신 내용과 글을 지웠어요</p>
      <Link className="action mt-6" href="/product">
        새로 시작하기
      </Link>
    </Notice>
  ) : (
    <Notice title="이 기기에서는 열 수 없어요">
      <p className="mt-4">
        결제할 때 적은 이메일로 다시 보는 링크를 받아 보세요
      </p>
      <Link className="action mt-6" href="/find">
        링크 받기
      </Link>
    </Notice>
  );
}
export function Refunded() {
  return (
    <section>
      <h1 className="title">환불된 이야기예요</h1>
      <p className="mt-4">무료로 본 이야기는 계속 볼 수 있어요</p>
    </section>
  );
}
export function Failed() {
  return (
    <section>
      <h1 className="title">이야기를 완성하지 못했어요</h1>
      <p className="mt-4">
        결제하신 금액은 모두 돌려드릴게요. 따로 신청하지 않으셔도 돼요
      </p>
      <Link className="minor" href="/legal/refund">
        문의하기
      </Link>
    </section>
  );
}
export function Closed() {
  return (
    <section>
      <h1 className="title">지금은 판매를 쉬고 있어요</h1>
      <p className="mt-4">이미 사신 이야기는 계속 볼 수 있어요</p>
    </section>
  );
}
