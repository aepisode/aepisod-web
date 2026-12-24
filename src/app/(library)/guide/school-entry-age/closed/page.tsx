import Link from "next/link";
export const metadata = {
  title: "초등학교 입학 나이 | 애피소드",
  robots: { index: false, follow: false },
};
export default function Closed() {
  return (
    <main className="page">
      <h1 className="font-title text-display">초등학교 입학 나이</h1>
      <p className="mt-4 text-reading">
        2027년 3월 입학을 위한 조기입학·입학연기 신청은 2026년 12월 31일에
        끝났어요.
      </p>
      <Link href="/guide" className="minor mt-6">
        육아 글 모음
      </Link>
    </main>
  );
}
