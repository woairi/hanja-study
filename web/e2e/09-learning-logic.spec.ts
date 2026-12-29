/**
 * 학습 로직 회귀 테스트: 복습 저장 / 퀴즈 점수 / 이어하기 / 빈 화면
 */
import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

type Kanji = { id: string; hanja: string; meaning: string; reading: string; gradeLabel: string };
type Prog = { correct: number; wrong: number; consecutiveCorrect: number; nextReviewAt: number; mastered: boolean };

const KANJI: Kanji[] = JSON.parse(fs.readFileSync(path.resolve("src/data/kanji.json"), "utf8"));
const GRADE8 = KANJI.filter((k) => k.gradeLabel === "8급");
const DAY = 24 * 60 * 60 * 1000;

async function seedDue(page: Page, count: number) {
  const progress: Record<string, Prog> = {};
  for (const k of GRADE8.slice(0, count)) {
    progress[k.id] = { correct: 1, wrong: 0, consecutiveCorrect: 1, nextReviewAt: Date.now() - DAY, mastered: false };
  }
  await page.goto("/~offline");
  await page.evaluate(
    (p) => localStorage.setItem("hanja-study:state", JSON.stringify({ version: 3, progress: p })),
    progress,
  );
}

async function readProgress(page: Page): Promise<Record<string, Prog>> {
  return page.evaluate(() => JSON.parse(localStorage.getItem("hanja-study:state") || "{}").progress);
}

async function studyThenQuiz(page: Page, n: number) {
  await page.goto(`/study?grade=8급&n=${n}`);
  for (let i = 0; i < n; i++) await page.getByTestId("study-next").click();
  await page.getByTestId("study-quiz-start").click();
  await expect(page.getByTestId("quiz-counter")).toHaveText(`1/${n * 2}`);
}

/** 현재 문제를 정답으로 풀고 다음 화면까지 기다린다 */
async function answerCorrectly(page: Page) {
  const counter = page.getByTestId("quiz-counter");
  const before = await counter.innerText();
  const prompt = await page.getByTestId("quiz-prompt").innerText();
  const quoted = prompt.match(/“(.+)”/)![1];

  let answer: string;
  if (prompt.includes("의 뜻은")) answer = KANJI.find((k) => k.hanja === quoted)!.meaning;
  else if (prompt.includes("의 음은")) answer = KANJI.find((k) => k.hanja === quoted)!.reading;
  else answer = GRADE8.find((k) => `${k.meaning} ${k.reading}` === quoted)!.hanja;

  const options = (await page.locator('[data-testid^="quiz-option-"]').allInnerTexts()).map((t) => t.trim());
  await page.getByTestId(`quiz-option-${options.indexOf(answer) + 1}`).click();
  await page.getByTestId("quiz-confirm").click();
  await expect(page.getByText("정답!")).toBeVisible();
  await expect(async () => {
    const done = page.url().includes("/quiz/result");
    expect(done || (await counter.innerText({ timeout: 200 })) !== before).toBe(true);
  }).toPass({ timeout: 5000 });
}

test.describe("복습 모드", () => {
  test("'기억나'를 누르면 복습 대기에서 빠진다", async ({ page }) => {
    await seedDue(page, 3);
    await page.goto("/study?grade=8급&n=5&review=1");

    for (let i = 0; i < 3; i++) {
      await page.getByTestId("study-reveal").click();
      await page.getByTestId("review-known").click();
    }
    await expect(page.getByRole("heading", { name: "복습 완료!" })).toBeVisible();

    await page.goto("/");
    await expect(page.getByTestId("home-mission")).toContainText("새 한자");
    await expect(page.getByTestId("home-mission")).not.toContainText("복습");
    await expect(page.getByTestId("home-review")).toHaveCount(0);
  });

  test("'헷갈려'를 누르면 오답으로 기록되고 다시 복습 일정에 잡힌다", async ({ page }) => {
    await seedDue(page, 1);
    await page.goto("/study?grade=8급&n=5&review=1");
    await page.getByTestId("study-reveal").click();
    await page.getByTestId("review-unsure").click();
    await expect(page.getByRole("heading", { name: "복습 완료!" })).toBeVisible();

    const p = (await readProgress(page))[GRADE8[0].id];
    expect(p).toMatchObject({ wrong: 1, consecutiveCorrect: 0 });
    expect(p.nextReviewAt).toBeGreaterThan(Date.now());
    expect(p.nextReviewAt).toBeLessThanOrEqual(Date.now() + DAY);
  });

  test("뜻/음을 보기 전에는 넘어갈 수 없다", async ({ page }) => {
    await seedDue(page, 1);
    await page.goto("/study?grade=8급&n=5&review=1");
    await expect(page.getByTestId("study-reveal")).toBeVisible();
    await expect(page.getByTestId("study-next")).toHaveCount(0);
    await expect(page.getByTestId("review-known")).toHaveCount(0);
  });

  test("복습할 것이 없으면 안내와 나가는 버튼이 보인다", async ({ page }) => {
    await page.goto("/study?grade=8급&n=5&review=1");
    await expect(page.getByTestId("study-empty-home")).toBeVisible();
  });

  test("복습은 진행 중이던 이어하기를 덮어쓰지 않는다", async ({ page }) => {
    await seedDue(page, 1);
    await page.goto("/study?grade=8급&n=5");
    await page.getByTestId("study-next").click();
    await expect(page.getByText("2/5")).toBeVisible();
    await page.goto("/study?grade=8급&n=5&review=1");
    await expect(page.getByTestId("study-reveal")).toBeVisible();

    await page.goto("/");
    await page.getByTestId("home-resume-cta").click();
    await expect(page.getByText("2/5")).toBeVisible();
  });

  test("약점 복습을 끝내고 한 번 더 할 수 있다", async ({ page }) => {
    await seedDue(page, 1);
    await page.goto("/study?grade=8급&n=5&review=1");
    await page.getByTestId("study-reveal").click();
    await page.getByTestId("review-unsure").click();

    for (let i = 0; i < 2; i++) {
      await page.getByTestId("study-more-weak").click();
      await page.getByTestId("study-reveal").click();
      await page.getByTestId("review-unsure").click();
      await expect(page.getByRole("heading", { name: "약점 복습 완료!" })).toBeVisible();
    }
  });
});

test.describe("퀴즈 점수", () => {
  test("'이전'으로 돌아가면 다시 풀 수 없고 점수도 늘지 않는다", async ({ page }) => {
    await studyThenQuiz(page, 2);
    await answerCorrectly(page);
    await page.getByTestId("quiz-prev").click();

    await expect(page.getByTestId("quiz-counter")).toHaveText("1/4");
    await expect(page.getByText("정답!")).toBeVisible();
    await expect(page.getByTestId("quiz-option-1")).toBeDisabled();
    await page.getByTestId("quiz-confirm").click();
    await expect(page.getByTestId("quiz-counter")).toHaveText("2/4");

    for (let i = 0; i < 3; i++) await answerCorrectly(page);
    await expect(page.getByTestId("quiz-result-score")).toHaveText("4 / 4");
  });

  test("새 탭에서 이어해도 앞에서 맞힌 점수가 유지된다", async ({ page, context }) => {
    await studyThenQuiz(page, 2);
    await answerCorrectly(page);
    await answerCorrectly(page);
    const third = await page.getByTestId("quiz-prompt").innerText();
    await page.close();

    const tab = await context.newPage();
    await tab.goto("/");
    await tab.getByTestId("home-resume-cta").click();
    await expect(tab.getByTestId("quiz-counter")).toHaveText("3/4");
    await expect(tab.getByTestId("quiz-prompt")).toHaveText(third);

    await answerCorrectly(tab);
    await answerCorrectly(tab);
    await expect(tab.getByTestId("quiz-result-score")).toHaveText("4 / 4");
  });

  test("복습할 것이 없으면 결과 화면이 다음 미션을 권한다", async ({ page }) => {
    await studyThenQuiz(page, 1);
    await answerCorrectly(page);
    await answerCorrectly(page);

    const cta = page.getByTestId("quiz-result-primary-cta");
    await expect(cta).toHaveText("다음 미션 가기");
    await cta.click();
    await expect(page.getByTestId("study-reveal")).toBeVisible();
  });
});
