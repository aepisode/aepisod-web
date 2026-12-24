"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  loginBook,
  requestPhoto,
  recordDelivery,
} from "@/features/storybook/actions";
import { unwrap } from "@/blocks/action-result";

type Props =
  | { kind: "login" }
  | { kind: "deliver"; id: string }
  | { kind: "photo"; id: string; path: string; label: string };
export function Controls(props: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      method="post"
      className="mt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        setBusy(true);
        try {
          if (props.kind === "photo") {
            location.assign(await unwrap(requestPhoto(props.id, props.path)));
            return;
          }
          if (props.kind === "login")
            await unwrap(
              loginBook(String(new FormData(e.currentTarget).get("key"))),
            );
          else await unwrap(recordDelivery(props.id));
          router.refresh();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {props.kind === "login" && (
        <label>
          관리자 키
          <input
            required
            className="field my-3"
            type="password"
            name="key"
            autoComplete="off"
          />
        </label>
      )}
      {props.kind === "deliver" && (
        <label className="mb-4 flex items-center gap-3">
          <input type="checkbox" required />
          동화와 영상을 이메일로 보냈습니다.
        </label>
      )}
      <button
        disabled={busy}
        className={props.kind === "photo" ? "minor" : "action"}
      >
        {props.kind === "login"
          ? "관리 화면 열기"
          : props.kind === "deliver"
            ? "발송 시각 기록"
            : props.label + " 사진 내려받기"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
