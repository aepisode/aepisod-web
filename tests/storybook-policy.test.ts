import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { testSeller } from "./storybook-seller";
import { book } from "../src/products/storybook/product";
import {
  sellerDetails,
  recipientNotice,
  liveStory,
  checkoutProduct,
} from "../src/integrations/storybook-config";
import { prepareIllustration } from "../src/integrations/storybook";

test("사업자 표시 항목 생략, 필수 문의처와 결제 준비 확인", () => {
  const old = process.env;
  try {
    process.env = {
      ...old,
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      AEPISOD_DATABASE_URL: "mock",
      STORYBOOK_PHOTO_KEY: "0".repeat(64),
      STORYBOOK_ADMIN_TOKEN: randomUUID(),
      GROBLE_STORYBOOK_URL: "https://groble.im/payment/pcum39",
      GROBLE_STORYBOOK_PRICE_KRW: "4900",
      STORYBOOK_OPEN: "1",
      GROBLE_WEBHOOK_SECRET: randomUUID(),
      DISCORD_PAYMENT_WEBHOOK_URL:
        "https://discord.com/api/webhooks/0/" + randomUUID(),
    };
    delete process.env.STORYBOOK_PREVIEW_UNTIL;
    delete process.env.STORYBOOK_BUSINESS;
    process.env.STORYBOOK_AI_TRANSFER = "0";
    assert(liveStory());
    assert.equal(checkoutProduct(), "pcum39");
    process.env.GROBLE_STORYBOOK_URL = "https://www.groble.im/payment/other";
    assert(!liveStory());
    process.env.GROBLE_STORYBOOK_URL = book.checkouts.BVfkKG;
    assert(liveStory());
    assert.equal(checkoutProduct(), "BVfkKG");
    process.env.STORYBOOK_AI_TRANSFER = "1";
    assert(!liveStory());
    process.env.STORYBOOK_AI_TRANSFER = "0";
    const config = {
      ...testSeller,
      business: "",
      representative: " ",
      businessNumber: "",
      mailOrderRegistration: "",
      address: "",
      telephone: "",
    };
    process.env.STORYBOOK_BUSINESS = JSON.stringify(config);
    assert(liveStory());
    for (const field of ["email", "privacyOfficer"]) {
      process.env.STORYBOOK_BUSINESS = JSON.stringify({
        ...config,
        [field]: " ",
      });
      assert(!liveStory());
    }
    process.env.STORYBOOK_BUSINESS = JSON.stringify(config);
    for (const field of [
      "STORYBOOK_OPEN",
      "GROBLE_WEBHOOK_SECRET",
      "DISCORD_PAYMENT_WEBHOOK_URL",
      "STORYBOOK_PHOTO_KEY",
    ]) {
      const before = process.env[field];
      delete process.env[field];
      assert(!liveStory());
      process.env[field] = before;
    }
  } finally {
    process.env = old;
  }
});
test("사진 전송은 기본 차단, 동의 당시 업체·보관 0일 승인·결제·문자 발송이 일치할 때만 모의 응답", async () => {
  const old = process.env;
  try {
    const approved = { ...testSeller, aiZeroRetentionApproved: true };
    process.env = { ...old, STORYBOOK_BUSINESS: JSON.stringify(approved) };
    process.env.STORYBOOK_AI_TRANSFER = "1";
    const order = {
      paid: true,
      notified: true,
      overseas: true,
      version: book.consent,
      recipient: recipientNotice(sellerDetails()),
    };
    assert(order.recipient);
    delete process.env.STORYBOOK_AI_TRANSFER;
    let calls = 0;
    const fake = async () => {
      calls++;
      return "mock";
    };
    assert.equal(await prepareIllustration(order, fake), undefined);
    process.env.STORYBOOK_AI_TRANSFER = "1";
    for (const change of [
      { paid: false },
      { notified: false },
      { overseas: false },
      { recipient: undefined },
      { version: "old" },
    ])
      assert.equal(
        await prepareIllustration({ ...order, ...change }, fake),
        undefined,
      );
    for (const config of [
      testSeller,
      { ...approved, aiCompany: "" },
      { ...approved, aiCompany: "다른 회사" },
      { ...approved, aiRetentionDays: 7 },
      { ...approved, noTrainingOrRetention: false },
    ]) {
      process.env.STORYBOOK_BUSINESS = JSON.stringify(config);
      assert.equal(await prepareIllustration(order, fake), undefined);
    }
    assert.equal(calls, 0);
    process.env.STORYBOOK_BUSINESS = JSON.stringify(approved);
    assert.equal(await prepareIllustration(order, fake), "mock");
    assert.equal(calls, 1);
  } finally {
    process.env = old;
  }
});
