import { test, expect } from "@playwright/test";

const ORDER = ["8급", "7급Ⅱ", "7급", "6급Ⅱ", "6급", "5급Ⅱ", "5급", "4급Ⅱ", "4급"];

for (const path of ["/settings", "/exam"]) {
  test(`${path} 급수 버튼은 쉬운 급수부터 나온다`, async ({ page }) => {
    await page.goto(path);
    const buttons = page.getByRole("button", { name: /^[4-8]급Ⅱ?$/ });
    await expect(buttons).toHaveText(ORDER);
  });
}

test("5급Ⅱ로 학습하면 실제 한자어 예시가 나온다", async ({ page }) => {
  await page.goto(`/study?grade=${encodeURIComponent("5급Ⅱ")}&n=3`);
  await expect(page.getByText("5급Ⅱ · 1/3")).toBeVisible();
  await page.getByRole("button", { name: "뜻/음 보기" }).click();
  await expect(page.locator("main")).toContainText(/[가-힣]+\([一-鿿─]+\)/);
});

test("5급Ⅱ 급수 도전을 시작할 수 있다", async ({ page }) => {
  await page.goto("/exam");
  await page.getByRole("button", { name: "5급Ⅱ", exact: true }).click();
  await page.getByRole("link", { name: /도전 시작/ }).click();
  await expect(page).toHaveURL(/exam\/.+/);
});
