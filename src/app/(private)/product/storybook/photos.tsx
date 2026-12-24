"use client";
import { useEffect, useState, useRef } from "react";
import { book, type Details, type Draft } from "@/products/storybook/product";
import { uploadBook } from "@/features/storybook/actions";
import { unwrap } from "@/blocks/action-result";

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
      if (blob && blob.size <= 1_000_000)
        return new File([blob], "family.jpg", { type: "image/jpeg" });
    }
    throw Error();
  } finally {
    image.close();
  }
}
function Thumbnail({ file }: { file: File }) {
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
      className="size-20 rounded-control object-cover"
    />
  );
}
export function Photos({
  details,
  onSaved,
  back,
}: {
  details: Details;
  onSaved: (draft: Draft) => void;
  back: () => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [agreed, setAgreed] = useState([false, false, false]);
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
              version: book.consent,
              guardian: agreed[0],
              collection: agreed[1],
              overseas: agreed[2],
              labels: photos.map((p) => p.label),
            },
            photos.map((p) => p.file),
          ),
        ),
      );
    } catch (e) {
      setFailed(true);
      setError("저장하지 못했어요. " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy} className="min-w-0">
      <div className="flex items-center justify-between">
        <button className="minor" onClick={back}>
          이전
        </button>
        <span className="text-label text-ink-sub tabular-nums">6 / 6</span>
      </div>
      <h1 className="title mt-4" tabIndex={-1}>
        가족사진을 골라 주세요
      </h1>
      <p className="mt-3">
        아이와 가족의 얼굴이 잘 보이는 사진을 1~5장 골라 주세요. 따로 찍은
        사진도 괜찮아요.
      </p>
      <div className="mt-5 space-y-4">
        {photos.map(({ id, file, label }, i) => (
          <div key={id} className="flex items-center gap-3">
            <Thumbnail file={file} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <label htmlFor={id} className="text-label">
                  사진 {i + 1}에 나온 사람
                </label>
                <button
                  className="minor"
                  onClick={() => setPhotos(photos.filter((p) => p.id !== id))}
                  aria-label={"사진 " + (i + 1) + " 빼기"}
                >
                  빼기
                </button>
              </div>
              <input
                id={id}
                value={label}
                className="field"
                maxLength={80}
                placeholder="왼쪽부터 엄마, 아이"
                onChange={(e) =>
                  setPhotos(
                    photos.map((p) =>
                      p.id === id ? { ...p, label: e.target.value } : p,
                    ),
                  )
                }
              />
            </div>
          </div>
        ))}
        {photos.length < 5 && (
          <label className="action secondary cursor-pointer has-focus-visible:outline-2">
            사진 추가 ({photos.length}/5)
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
      <h2 className="mt-8 text-heading">보호자 동의</h2>
      <p className="mt-2 text-label text-ink-sub">
        모두 필수예요. 동의하지 않으면 신청할 수 없어요. {book.erasure}
      </p>
      <div className="mt-2 divide-y divide-line">
        {book.agreements.map(([label, help], i) => (
          <label
            key={label}
            className="flex cursor-pointer items-start gap-3 py-4"
          >
            <input
              className="mt-1"
              type="checkbox"
              checked={agreed[i]}
              onChange={() =>
                setAgreed(agreed.map((v, j) => (i === j ? !v : v)))
              }
            />
            <span>
              <strong className="font-semibold">{label}</strong>
              <span className="mt-1 block text-label text-ink-sub">{help}</span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        className="action mt-4"
        disabled={
          !photos.length ||
          photos.some((p) => !p.label.trim()) ||
          !agreed.every(Boolean)
        }
        onClick={submit}
      >
        {busy
          ? "사진을 확인하고 있어요"
          : failed
            ? "다시 시도하기"
            : "동의하고 사진 올리기"}
      </button>
    </fieldset>
  );
}
