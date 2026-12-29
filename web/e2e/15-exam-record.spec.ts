/**
 * 급수 도전에서 푼 문제가 진도·통계에 남는지
 */
import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

type Kanji = { id: string; hanja: string; meaning: string; reading: string };
const KANJI: Kanji[] = JSON.parse(fs.readFileSync(path.resolve("src/data/kanji.json"), "utf8"));

const readState = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hanja-study:state") || "{}"));

// 한국 시간 12월 30일 오전 8시 = UTC로는 아직 29일
test.use({ timezoneId: "Asia/Seoul" });
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date("2026-12-30T08:00:00+09:00")));

/** 독음 문제에 정답 또는 오답으로 답하고 그 한자를 돌려준다 */
async function answerReading(page: Page, n: number, correct: boolean) {
  await expect(page.getByText(`${n} / 10`)).toBeVisible();
  const hanja = (await page.locator("main .text-4xl").innerText()).trim();
  const kanji = KANJI.find((k) => k.hanja === hanja)!;
  const options = page.locator("main button.rounded-2xl");
  const texts = (await options.allInnerTexts()).map((t) => t.trim());
  await options.nth(texts.findIndex((t) => (t === kanji.reading) === correct)).click();
  return kanji;
}

test("카드로 배운 적 없는 한자도 진도와 오늘 통계에 남는다", async ({ page }) => {
  await page.goto("/exam/session?grade=8급&mode=type_practice&type=read_hanja");
  const right = await answerReading(page, 1, true);
  const wrong = await answerReading(page, 2, false);
  await expect(page.getByTestId("exam-next")).toBeVisible();

  const st = await readState(page);
  expect(st.progress[right.id]).toMatchObject({ correct: 1, wrong: 0, consecutiveCorrect: 1 });
  expect(st.progress[wrong.id]).toMatchObject({
    correct: 0,
    wrong: 1,
    nextReviewAt: new Date("2026-12-31T00:00:00+09:00").getTime(),
  });
  expect(st.stats.daily).toEqual({ "2026-12-30": { answered: 2, correct: 1, wrong: 1 } });
});

test("사자성어 문제는 통계에만 남고 한자 진도는 만들지 않는다", async ({ page }) => {
  await page.goto("/exam/session?grade=6급&mode=type_practice&type=idiom");
  await page.locator("main button.rounded-2xl").first().click();

  const st = await readState(page);
  expect(st.stats.daily["2026-12-30"].answered).toBe(1);
  expect(st.progress).toEqual({});
});

test("짝짓기는 틀려도 다시 고를 수 있으므로 처음 보는 한자를 '맞힘'으로 남기지 않는다", async ({ page }) => {
  await page.goto("/exam/session?grade=8급&mode=type_practice&type=matching");
  const buttons = page.locator("main button.rounded-2xl");
  await expect(buttons).toHaveCount(8);
  for (const hanja of (await buttons.allInnerTexts()).slice(0, 4)) {
    const k = KANJI.find((x) => x.hanja === hanja.trim())!;
    await buttons.filter({ hasText: hanja.trim() }).click();
    await page.getByRole("button", { name: `${k.meaning} ${k.reading}`, exact: true }).click();
  }
  // 다음 짝짓기가 저절로 풀리지 않고 기다린다
  await expect(page.getByText("2 / 10")).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.getByText("2 / 10")).toBeVisible();

  const st = await readState(page);
  expect(st.stats.daily["2026-12-30"].answered).toBe(1);
  expect(st.progress).toEqual({});
});
