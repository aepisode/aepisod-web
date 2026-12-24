export function LegalLinks() {
  return (
    <nav aria-label="이용 안내" className="mt-6 flex flex-wrap gap-x-4">
      <a className="minor" target="_blank" href="/legal/privacy">
        개인정보 처리방침
      </a>
      <a className="minor" target="_blank" href="/legal/terms">
        이용약관
      </a>
      <a className="minor" target="_blank" href="/legal/refund">
        환불 안내
      </a>
    </nav>
  );
}
