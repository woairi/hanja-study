/**
 * 정답/오답 표시: 선택 표시는 정답 표시와 구분되고, 오답 해설은 직접 넘길 때까지 남는다
 */
import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

type Kanji = { hanja: string; meaning: string; reading: string; gradeLabel: string };
const KANJI: Kanji[] = JSON.parse(fs.readFileSync(path.resolve("src/data/kanji.json"), "utf8"));

async function startQuiz(page: Page) {
  await page.goto("/study?grade=8급&n=2");
  for (let i = 0; i < 2; i++) await page.getByTestId("study-next").click();
  await page.getByTestId("study-quiz-start").click();
  await expect(page.getByTestId("quiz-counter")).toHaveText("1/4");
}

/** 정답이 아닌 보기 */
async function wrongOption(page: Page) {
  const prompt = await page.getByTestId("quiz-prompt").innerText();
  const quoted = prompt.match(/“(.+)”/)![1];
  const k = KANJI.find((x) => x.hanja === quoted || (x.gradeLabel === "8급" && `${x.meaning} ${x.reading}` === quoted))!;
  const right = [k.hanja, k.meaning, k.reading];
  const texts = (await page.locator('[data-testid^="quiz-option-"]').allInnerTexts()).map((t) => t.trim());
  return page.getByTestId(`quiz-option-${texts.findIndex((t) => !right.includes(t)) + 1}`);
}

test.describe("퀴즈", () => {
  test("고르기만 했을 때는 정답 표시(✅)가 나오지 않는다", async ({ page }) => {
    await startQuiz(page);
    const option = page.getByTestId("quiz-option-1");
    await option.click();

    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(option).toContainText("선택");
    await expect(option).not.toContainText("✅");
  });

  test("틀리면 해설이 '다음'을 누를 때까지 남는다", async ({ page }) => {
    await startQuiz(page);
    await (await wrongOption(page)).click();
    await page.getByTestId("quiz-confirm").click();
    await page.waitForTimeout(2500);

    await expect(page.getByText(/아깝다! 정답은/)).toBeInViewport();
    await expect(page.getByTestId("quiz-counter")).toHaveText("1/4");
    await page.getByTestId("quiz-confirm").click();
    await expect(page.getByTestId("quiz-counter")).toHaveText("2/4");
  });

  test("작은 화면에서도 해설이 하단 버튼에 가려지지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await startQuiz(page);
    await (await wrongOption(page)).click();
    await page.getByTestId("quiz-confirm").click();

    await expect(async () => {
      const note = (await page.getByTestId("quiz-feedback").boundingBox())!;
      const bar = (await page.getByTestId("quiz-actions").boundingBox())!;
      expect(note.y + note.height).toBeLessThanOrEqual(bar.y);
    }).toPass({ timeout: 3000 });
  });

  test("'확인'을 빠르게 두 번 눌러도 해설을 건너뛰지 않는다", async ({ page }) => {
    await startQuiz(page);
    await (await wrongOption(page)).click();
    await page.getByTestId("quiz-confirm").dblclick();
    await page.waitForTimeout(1500);

    await expect(page.getByTestId("quiz-counter")).toHaveText("1/4");
  });
});

test.describe("급수 도전", () => {
  test("틀리면 정답이 '다음'을 누를 때까지 남는다", async ({ page }) => {
    // 독음 문제: 보기 중 아무거나 고르며 오답이 나올 때까지 진행
    await page.goto("/exam/session?grade=8급&mode=quick&type=read_hanja");
    for (let n = 1; n <= 10; n++) {
      await expect(page.getByText(`${n} / 10`)).toBeVisible();
      await page.locator("main button.rounded-2xl").first().click();
      if (await page.getByText(/오답/).isVisible()) {
        await page.waitForTimeout(2000);
        await expect(page.getByText(/오답/)).toBeInViewport();
        await page.getByTestId("exam-next").click();
        await expect(page.getByText(/오답/)).toHaveCount(0);
        return;
      }
    }
    throw new Error("오답이 한 번도 나오지 않음");
  });
});
