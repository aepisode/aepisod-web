import { test, expect } from "@playwright/test";
test("운영 서버에 견본, 모의 판매와 결제가 노출되지 않음", async ({
  page,
  request,
  baseURL,
}) => {
  for (const path of [
    "/styles",
    "/find",
    "/product/little-mountain",
    "/product/little-mountain/start",
  ]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/모의 결제/)).toHaveCount(0);
  }
  const response = await request.post("/api/flow", {
    headers: { Origin: baseURL! },
    data: { action: "pay" },
  });
  expect(response.status()).toBe(404);
});
