/**
 * 글자 대비 점검 (밝은 화면·다크모드)
 * - axe는 body 그라데이션 때문에 대비를 "판정 불가"로 넘기므로 직접 계산한다.
 */
import { test, expect, type Page } from "@playwright/test";

const DAY = 24 * 60 * 60 * 1000;

/** 화면에 보이는 글자 중 배경과 대비가 부족한 것 (WCAG AA: 4.5, 큰 글자 3) */
async function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type RGBA = [number, number, number, number];
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", {
      willReadFrequently: true,
    })!;
    const parse = (css: string): RGBA => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const over = (top: RGBA, base: RGBA): RGBA =>
      [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3])).concat(1) as RGBA;
    const lum = (c: RGBA) => {
      const [r, g, b] = c.slice(0, 3).map((v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: RGBA, b: RGBA) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };

    /** 가능한 배경색들 (그라데이션이면 각 색을 모두 본다) */
    const backgrounds = (el: Element | null): RGBA[] => {
      if (!el || el === document.documentElement) return [[255, 255, 255, 1]];
      const cs = getComputedStyle(el);
      const base = el === document.body ? [parse(cs.backgroundColor)] : null;
      const below = base ?? backgrounds(el.parentElement);
      const stops = el === document.body ? [] : cs.backgroundImage.match(/rgba?\([^)]*\)/g) ?? [];
      const layers = stops.length ? stops.map(parse) : [parse(cs.backgroundColor)];
      return base ?? layers.flatMap((l) => below.map((b) => over(l, b)));
    };

    const bad = new Set<string>();
    const check = (el: Element, text: string) => {
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      if (cs.visibility === "hidden" || box.width === 0 || box.height === 0) return;
      if (el.closest("nextjs-portal, title, script, style, [aria-hidden=true], :disabled, .opacity-40")) return;
      const size = parseFloat(cs.fontSize);
      const min = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
      const worst = Math.min(...backgrounds(el).map((bg) => ratio(over(parse(cs.color), bg), bg)));
      if (worst < min) bad.add(`${worst.toFixed(2)} "${text.trim().slice(0, 24)}" (${el.tagName.toLowerCase()})`);
    };

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent ?? "";
      if (/[\p{L}\p{N}]/u.test(text)) check(walker.currentNode.parentElement!, text);
    }
    document.querySelectorAll("input, textarea, select").forEach((el) => check(el, (el as HTMLInputElement).value || "입력칸"));
    return [...bad];
  });
}

async function seed(page: Page) {
  await page.addInitScript((day) => {
    if (localStorage.getItem("hanja-study:state")) return;
    const now = Date.now();
    const progress: Record<string, unknown> = {};
    for (let i = 1; i <= 8; i++) {
      progress[`8급-00${i}`] = { correct: 2, wrong: 3, consecutiveCorrect: 1, nextReviewAt: now - day, mastered: false };
    }
    localStorage.setItem(
      "hanja-study:state",
      JSON.stringify({
        version: 3,
        progress,
        stats: { quizAnswered: 5, daily: { [new Date().toISOString().slice(0, 10)]: { answered: 5, correct: 3, wrong: 2 } } },
        gamification: { xpTotal: 150, level: 2, examClearCount: 1, badges: ["8급"] },
        examHistory: [
          { grade: "8급", mode: "quick", score: 8, total: 10, passed: true, finishedAt: now, byType: {} },
          { grade: "7급", mode: "quick", score: 3, total: 10, passed: false, finishedAt: now, byType: {} },
        ],
      }),
    );
  }, DAY);
}

const PAGES = [
  "/",
  "/onboarding",
  "/settings",
  "/parents",
  "/progress",
  "/progress/report",
  "/progress/export",
  "/exam",
  "/exam/history",
  "/exam/session?grade=8급&mode=quick",
  "/study?grade=8급&n=5&review=1",
  "/about",
  "/~offline",
];

for (const theme of ["밝은 화면", "기기 다크모드", "설정에서 다크 선택"] as const) {
  test.describe(`글자 대비 (${theme})`, () => {
    test.use({ colorScheme: theme === "기기 다크모드" ? "dark" : "light" });

    test.beforeEach(async ({ page }) => {
      await seed(page);
      if (theme === "설정에서 다크 선택") {
        await page.addInitScript(() => localStorage.setItem("hanja-study:theme", "dark"));
      }
    });

    for (const path of PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.locator("details").evaluateAll((els) => els.forEach((el) => ((el as HTMLDetailsElement).open = true)));
        expect(await lowContrast(page)).toEqual([]);
      });
    }

    test("학습 → 퀴즈 → 결과", async ({ page }) => {
      await page.goto("/study?grade=8급&n=1");
      await page.getByTestId("study-reveal").click();
      expect(await lowContrast(page), "학습 카드").toEqual([]);
      await page.getByTestId("study-next").click();
      await expect(page.getByTestId("study-quiz-start")).toBeVisible();
      expect(await lowContrast(page), "학습 완료").toEqual([]);

      await page.getByTestId("study-quiz-start").click();
      const option = page.getByTestId("quiz-option-1");
      await option.click();
      await page.waitForTimeout(300); // 색 전환이 끝난 뒤 측정
      expect(await lowContrast(page), "보기 선택").toEqual([]);

      const quiz = page.url();
      while (page.url() === quiz) {
        await option.click();
        await page.getByTestId("quiz-confirm").click();
        await page.waitForTimeout(300);
        expect(await lowContrast(page), "채점").toEqual([]);
        // 정답은 자동으로, 오답은 "다음"을 눌러 넘어간다
        const next = page.getByRole("button", { name: "다음", exact: true });
        const correct = page.getByText("정답!");
        if (await correct.isVisible()) await correct.waitFor({ state: "hidden" });
        else await next.click();
        await page.waitForTimeout(300);
      }
      await expect(page.getByTestId("quiz-result-score")).toBeVisible();
      expect(await lowContrast(page), "결과").toEqual([]);
    });
  });
}
