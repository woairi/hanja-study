/**
 * 보상: 퀴즈 XP 적립, 급수 뱃지는 실제 도전에서만
 */
import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

type Kanji = { hanja: string; meaning: string; reading: string };
const KANJI: Kanji[] = JSON.parse(fs.readFileSync(path.resolve("src/data/kanji.json"), "utf8"));

const readState = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hanja-study:state") || "{}"));

/** 10문항 독음 문제를 모두 맞힌다 */
async function clearReadingExam(page: Page, mode: "type_practice" | "quick") {
  await page.goto(`/exam/session?grade=8급&mode=${mode}&type=read_hanja`);
  for (let n = 1; n <= 10; n++) {
    await expect(page.getByText(`${n} / 10`)).toBeVisible();
    const hanja = (await page.locator("main .text-4xl").innerText()).trim();
    const reading = KANJI.find((k) => k.hanja === hanja)!.reading;
    await page.locator("main button.rounded-2xl").filter({ hasText: new RegExp(`^${reading}$`) }).click();
  }
  await expect(page).toHaveURL(/\/exam\/result/);
}

test("퀴즈 결과에 나온 XP가 실제로 쌓이고 홈 레벨에 반영된다", async ({ page }) => {
  await page.goto("/~offline");
  await page.evaluate(() =>
    localStorage.setItem("hanja-study:state", JSON.stringify({ version: 3, gamification: { xpTotal: 95, level: 1, examClearCount: 0, badges: [] } })),
  );
  await page.goto("/study?grade=8급&n=1");
  await page.getByTestId("study-next").click();
  await page.getByTestId("study-quiz-start").click();

  // 다 맞힐 때까지가 아니라 끝날 때까지 정답만 고른다
  const counter = page.getByTestId("quiz-counter");
  await expect(counter).toHaveText("1/2");
  for (const at of ["1/2", "2/2"]) {
    await expect(counter).toHaveText(at);
    const prompt = await page.getByTestId("quiz-prompt").innerText();
    const quoted = prompt.match(/“(.+)”/)![1];
    const answer = prompt.includes("의 뜻은")
      ? KANJI.find((k) => k.hanja === quoted)!.meaning
      : prompt.includes("의 음은")
        ? KANJI.find((k) => k.hanja === quoted)!.reading
        : KANJI.find((k) => `${k.meaning} ${k.reading}` === quoted)!.hanja;
    const options = (await page.locator('[data-testid^="quiz-option-"]').allInnerTexts()).map((t) => t.trim());
    await page.getByTestId(`quiz-option-${options.indexOf(answer) + 1}`).click();
    await page.getByTestId("quiz-confirm").click();
  }

  await expect(page.getByTestId("quiz-result-xp")).toHaveText("+40");
  await expect(page.getByTestId("quiz-result-level")).toContainText("레벨 2 (35/100 XP)");
  expect((await readState(page)).gamification).toMatchObject({ xpTotal: 135, level: 2 });

  // 결과 화면을 다시 열어도 또 쌓이지 않는다
  await page.reload();
  await expect(page.getByTestId("quiz-result-xp")).toHaveText("+40");
  expect((await readState(page)).gamification.xpTotal).toBe(135);

  await page.goto("/");
  await expect(page.getByText("⭐ 레벨 2")).toBeVisible();
});

test("유형 훈련은 다 맞혀도 합격·뱃지가 없고, 다시 하면 같은 훈련이 열린다", async ({ page }) => {
  await clearReadingExam(page, "type_practice");
  await expect(page.getByRole("heading", { name: "훈련 완료!" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/합격/);
  expect((await readState(page)).gamification).toMatchObject({ xpTotal: 20, badges: [], examClearCount: 0 });

  await expect(page.getByRole("link", { name: /다시/ })).toHaveAttribute(
    "href",
    `/exam/session?grade=${encodeURIComponent("8급")}&mode=type_practice&type=read_hanja`,
  );

  await page.goto("/exam/history");
  await expect(page.getByText("0회 합격")).toBeVisible();
  await expect(page.getByText("❌")).toHaveCount(0);
});

test("예전에 유형 훈련으로 기록된 합격은 합격 횟수에서 뺀다", async ({ page }) => {
  await page.goto("/~offline");
  await page.evaluate(() => {
    const rec = { grade: "8급", score: 10, total: 10, passed: true, finishedAt: Date.now() };
    localStorage.setItem(
      "hanja-study:state",
      JSON.stringify({ version: 3, examHistory: [{ ...rec, mode: "type_practice" }, { ...rec, mode: "quick" }] }),
    );
  });
  await page.goto("/exam/history");
  await expect(page.getByText("1회 합격")).toBeVisible();
});
