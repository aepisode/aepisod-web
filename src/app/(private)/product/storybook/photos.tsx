"use client";
import { useEffect, useState, useRef } from "react";
import { book, type Details, type Draft } from "@/products/storybook/product";
import { uploadBook } from "@/features/storybook/actions";
import { unwrap } from "@/blocks/action-result";

import { Screen, Bar, Footer } from "./frame";

type Photo = { file: File; label: string; id: string };

// Bound the multipart request even for five large phone photos. Decoding and
// resizing happen on the device. The server independently strips metadata.
async function resize(file: File) {
  if (file.size > 20_000_000) throw Error();
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw Error();
    for (const width of [1920, 1440, 1024]) {
      const ratio = Math.min(1, width / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.88),
      );
      if (blob && blob.size <= 700_000)
        return new File([blob], "family.jpg", { type: "image/jpeg" });
    }
    throw Error();
  } finally {
    image.close();
  }
}
export function Thumbnail({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // Local blob previews cannot be routed through a remote image optimizer.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={image}
      width={80}
      height={80}
      alt=""
      className="size-full rounded-control object-cover"
    />
  );
}
export function Photos({
  source,
  consent,
  recipient,
  details,
  onSaved,
  back,
}: {
  details: Details;
  source: Record<string, string>;
  consent: React.ReactNode;
  recipient?: string;
  onSaved: (draft: Draft, file: File) => void;
  back: () => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [agreed, setAgreed] = useState(() =>
    book.agreements.map(() => false as boolean),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [requestKey] = useState(() => crypto.randomUUID());
  async function add(files: File[]) {
    setError("");
    if (files.length + photos.length > 5)
      return setError("사진은 모두 5장까지 고를 수 있어요.");
    setBusy(true);
    try {
      const added: Photo[] = [];
      for (const file of files)
        added.push({
          file: await resize(file),
          label: "",
          id: crypto.randomUUID(),
        });
      setPhotos([...photos, ...added]);
    } catch {
      setError(
        "사진을 열 수 없어요. 20MB 이하의 JPG, PNG, WebP 사진을 골라 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      onSaved(
        await unwrap(
          uploadBook(
            {
              ...details,
              requestKey,
              source,
              terms: agreed[3],
              version: book.consent,
              guardian: agreed[0],
              collection: agreed[0],
              familyPermission: agreed[1],
              overseas: agreed[2],
              recipient,
              labels: photos.map((p) => p.label),
            },
            photos.map((p) => p.file),
          ),
        ),
        photos[0].file,
      );
    } catch (e) {
      setFailed(true);
      setError("저장하지 못했어요. " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen busy={busy}>
      <Bar step={6} back={back} />
      <div className="arrival px-5 pt-4 pb-4">
        <h1 className="title" tabIndex={-1}>
          가족사진을 올려 주세요
        </h1>
        <p className="mt-2 text-ink-sub">
          얼굴이 잘 보이는 사진으로 1~5장이면 돼요.
        </p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {photos.map(({ file, id }, i) => (
            <div key={id} className="relative aspect-square">
              <Thumbnail file={file} />
              {photos.length > 1 && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-2 left-2 rounded-control bg-paper px-2 text-caption"
                >
                  사진 {i + 1}
                </span>
              )}
              <button
                type="button"
                className="absolute -top-1 -right-1 grid size-11 place-items-center"
                aria-label={"사진 " + (i + 1) + " 빼기"}
                onClick={() => setPhotos(photos.filter((p) => p.id !== id))}
              >
                <span
                  aria-hidden="true"
                  className="grid size-6 place-items-center rounded-full bg-paper text-heading leading-none"
                >
                  ×
                </span>
              </button>
            </div>
          ))}
          {photos.length < 5 && (
            <label className="grid aspect-square cursor-pointer place-items-center rounded-control border border-dashed border-line-strong bg-surface text-label has-focus-visible:outline-2">
              사진 넣기
              <input
                className="sr-only"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  void add(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
        {photos.map(({ id, label }, i) => (
          <label key={id} className="mt-2 flex items-center gap-3 text-label">
            <span className="shrink-0">
              사진 {i + 1}
              <span className="sr-only">에 나온 사람</span>
            </span>
            <input
              value={label}
              className="field min-h-11 py-2"
              maxLength={80}
              placeholder="왼쪽부터 아이, 엄마"
              onChange={(e) =>
                setPhotos(
                  photos.map((p) =>
                    p.id === id ? { ...p, label: e.target.value } : p,
                  ),
                )
              }
            />
          </label>
        ))}
        <div className="mt-4 rounded-control bg-surface p-4 text-label text-ink-sub">
          <h2 className="mb-1 text-body font-semibold text-ink">
            사진은 동화 만드는 데만 써요
          </h2>
          <p>광고나 AI 학습에 쓰지 않아요.</p>
          <p>다른 고객에게 보이지 않아요.</p>
          <p>
            동화를 보내 드리고 7일 안에 원본을 지워요.
            <br />
            중간에 그만두면 1시간 안에 지워요.
          </p>
        </div>
        {!recipient && consent}
        <label className="mt-3 flex min-h-12 cursor-pointer items-center gap-3 border-b border-line font-semibold">
          <input
            type="checkbox"
            checked={agreed.every((v, i) => i === 2 || v)}
            onChange={(e) =>
              setAgreed(agreed.map((v, i) => (i === 2 ? v : e.target.checked)))
            }
          />
          {recipient ? "해외 이전 외 세 항목에 동의해요" : "모두 동의해요"}
        </label>
        {[0, 1, 3, ...(recipient ? [2] : [])].map((i) => (
          <div key={i}>
            {i === 2 && (
              <section className="mt-4 rounded-control bg-surface p-4 text-label text-ink-sub">
                <h2 className="mb-1 text-body font-semibold text-ink">
                  가족사진 해외 이전 동의
                </h2>
                {consent ? null : (
                  <p>모의 신청에서는 가족사진을 외부로 보내지 않아요.</p>
                )}
                {consent}
              </section>
            )}
            <label className="flex min-h-12 cursor-pointer items-start gap-3 py-2.5 text-label">
              <input
                className="mt-0.5"
                type="checkbox"
                checked={agreed[i]}
                onChange={() =>
                  setAgreed(agreed.map((v, j) => (i === j ? !v : v)))
                }
              />
              <span>(필수) {book.agreements[i]}</span>
            </label>
          </div>
        ))}
      </div>
      <Footer error={error}>
        <button
          className="action"
          disabled={
            busy ||
            !photos.length ||
            photos.some((p) => !p.label.trim()) ||
            !agreed.every((v, i) => v || (i === 2 && !recipient))
          }
          onClick={submit}
        >
          {busy
            ? "사진을 확인하고 있어요"
            : failed
              ? "다시 시도하기"
              : "다 넣었어요"}
        </button>
      </Footer>
    </Screen>
  );
}
