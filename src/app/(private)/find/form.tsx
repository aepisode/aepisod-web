"use client";
import { useEffect, useState } from "react";
import { unwrap } from "@/blocks/action-result";
import { find, openLink } from "@/features/access/actions";

export default function Find() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    const token = location.hash.slice(1);
    if (!token) return;
    history.replaceState(null, "", "/find");
    unwrap(openLink({ token }))
      .then(({ id }) => location.replace("/result/" + id))
      .catch((e) => setStatus(e.message));
  }, []);
  return (
    <main className="page">
      <h1 className="title">결과 다시 받기</h1>
      <form
        className="mt-8"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await unwrap(find({ email }));
            setStatus(
              "적어 주신 이메일로 산 이야기가 있으면 링크를 보내 드려요.",
            );
          } catch (e) {
            setStatus((e as Error).message);
          }
        }}
      >
        <label className="text-label">
          결제할 때 쓴 이메일
          <input
            type="email"
            required
            className="field mt-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button className="action mt-6" disabled={!email.trim()}>
          링크 받기
        </button>
        <p role="status" className="mt-4">
          {status}
        </p>
      </form>
    </main>
  );
}
