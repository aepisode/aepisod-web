import "server-only";
import { book } from "@/products/storybook/product";
import { recipientNotice, sellerDetails } from "./storybook-config";
import sharp from "sharp";
import { FlowError } from "@/server/errors";

export async function normalizePhoto(file: File) {
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 24_000_000,
      failOn: "warning",
    });
    const { format, pages } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || (pages ?? 1) > 1)
      throw Error();
    // Re-encode the oriented pixels. No EXIF, GPS, filename or other metadata.
    return await image
      .rotate()
      .resize({
        width: 2048,
        height: 2048,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 90 })
      .toBuffer();
  } catch {
    throw new FlowError(
      400,
      "PHOTO",
      "사진을 읽지 못했어요. JPG, PNG, WebP 사진으로 다시 골라 주세요.",
    );
  }
}

// No network adapter is installed. Check the recorded consent before even
// loading photo bytes for any future provider.
export async function prepareIllustration<T>(
  order: {
    paid: boolean;
    notified: boolean;
    overseas: boolean;
    version: string;
    recipient?: string;
  },
  prepare: () => Promise<T>,
) {
  const s = sellerDetails();
  if (
    process.env.STORYBOOK_AI_TRANSFER !== "1" ||
    !s?.transfer?.aiZeroRetentionApproved ||
    !order.paid ||
    !order.notified ||
    order.overseas !== true ||
    order.version !== book.consent ||
    order.recipient !== recipientNotice(s)
  )
    return;
  return prepare();
}
