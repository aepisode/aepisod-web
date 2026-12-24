import "server-only";
import { z } from "zod";
import { book, grobleIds } from "@/products/storybook/product";

const text = z
  .string()
  .trim()
  .min(2)
  .max(1200)
  .refine((v) => !/(미정|확인 필요|초안|예시|TBD|TODO|\[|\])/i.test(v));
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (v == null || (typeof v === "string" && !v.trim()) ? undefined : v),
    schema.optional(),
  );
const seller = z.strictObject({
  business: optional(text),
  representative: optional(text),
  businessNumber: optional(z.string().regex(/^\d{3}-?\d{2}-?\d{5}$/)),
  address: optional(text),
  complaintsAddress: optional(text),
  telephone: optional(
    z
      .string()
      .regex(/^[0-9+ -]{8,20}$/)
      .refine((v) => v.replace(/\D/g, "").length >= 8),
  ),
  email: z.email().default("hapisode1219@gmail.com"),
  mailOrderRegistration: optional(text),
  businessInfoUrl: optional(
    z.url({
      protocol: /^https$/,
      hostname: /^(?:www\.)?ftc\.go\.kr$/,
    }),
  ),
  privacyOfficer: text.default("애피소드 팀 개인정보 담당"),
  effectiveDate: z.iso.date().default("2026-12-24"),
  paymentRoles: optional(text),
  processors: optional(text),
  internationalTransfers: optional(text),
  backupPolicy: optional(text),
  aiCompany: z.unknown().optional(),
  aiContact: z.unknown().optional(),
  aiCountries: z.unknown().optional(),
  aiRetentionDays: z.unknown().optional(),
  aiZeroRetentionApproved: z.unknown().optional(),
  noTrainingOrRetention: z.unknown().optional(),
  reviewed: z.unknown().optional(),
});
const recipient = z.object({
  aiCompany: text,
  aiContact: text,
  aiCountries: text,
  aiRetentionDays: z.literal(0),
  aiZeroRetentionApproved: z.literal(true),
  noTrainingOrRetention: z.literal(true),
  reviewed: z.literal(true),
});
export type Seller = NonNullable<ReturnType<typeof sellerDetails>>;
export function sellerDetails() {
  try {
    const config = seller.parse(
      JSON.parse(process.env.STORYBOOK_BUSINESS?.trim() || "{}"),
    );
    const transfer =
      process.env.STORYBOOK_AI_TRANSFER === "1"
        ? recipient.parse(config)
        : undefined;
    return { ...config, transfer };
  } catch {
    return undefined;
  }
}
export const localStory = () =>
  process.env.NODE_ENV !== "production" &&
  process.env.AEPISOD_DB !== "remote" &&
  process.env.AEPISOD_STORYBOOK_DEMO === "1";
export const remoteStory = () =>
  process.env.NODE_ENV === "production" &&
  process.env.VERCEL_ENV === "production" &&
  !!process.env.AEPISOD_DATABASE_URL &&
  /^[a-f0-9]{64}$/i.test(process.env.STORYBOOK_PHOTO_KEY ?? "") &&
  (process.env.STORYBOOK_ADMIN_TOKEN?.length ?? 0) >= 32;
export function checkoutProduct() {
  if (localStory()) return grobleIds[0];
  return Object.entries(book.checkouts).find(
    ([, url]) => url === process.env.GROBLE_STORYBOOK_URL,
  )?.[0];
}
export function checkoutConfigured() {
  return (
    !!checkoutProduct() &&
    Number(process.env.GROBLE_STORYBOOK_PRICE_KRW) === book.price
  );
}
// The private staged build can exercise persistence but can never redirect to Groble.
export function rehearsal() {
  return (
    remoteStory() &&
    !!process.env.VERCEL_URL &&
    Number(process.env.STORYBOOK_PREVIEW_UNTIL) > Date.now() &&
    readyForSale() &&
    (process.env.STORYBOOK_WORKER_TOKEN?.length ?? 0) >= 32
  );
}
export function readyForSale() {
  return (
    remoteStory() &&
    !!sellerDetails() &&
    checkoutConfigured() &&
    !!process.env.GROBLE_WEBHOOK_SECRET?.trim() &&
    /^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w.-]+$/.test(
      process.env.DISCORD_PAYMENT_WEBHOOK_URL ?? "",
    )
  );
}
export function liveStory() {
  return (
    !process.env.STORYBOOK_PREVIEW_UNTIL &&
    process.env.STORYBOOK_OPEN === "1" &&
    readyForSale()
  );
}
export const storyEnabled = () => localStory() || rehearsal() || liveStory();
export function storyHost(host: string | null) {
  if (localStory()) return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? "");
  return rehearsal()
    ? host === process.env.VERCEL_URL
    : host === "aepisod.com" &&
        remoteStory() &&
        !process.env.STORYBOOK_PREVIEW_UNTIL;
}

// Record exactly which recipient and retention policy the guardian saw.
// A recipient or policy change requires fresh consent.
export function recipientNotice(s: Seller | undefined) {
  if (!s?.transfer) return;
  return JSON.stringify({
    company: s.transfer.aiCompany,
    countries: s.transfer.aiCountries,
    contact: s.transfer.aiContact,
    retentionDays: s.transfer.aiRetentionDays,
    effectiveDate: s.effectiveDate,
  });
}
