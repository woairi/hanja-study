/**
 * 홈·하단 탭·학습 카드·보호자 화면
 */
import { test, expect, type Page } from "@playwright/test";

const DAY = 24 * 60 * 60 * 1000;

async function seed(page: Page, settings: Record<string, unknown> = {}, dueIds: string[] = []) {
  await page.addInitScript(
    ({ day, settings, dueIds }) => {
      if (localStorage.getItem("hanja-study:state")) return;
      const now = Date.now();
      const progress: Record<string, unknown> = {};
      for (let i = 1; i <= 8; i++) {
        progress[`8급-00${i}`] = { correct: 2, wrong: 3, consecutiveCorrect: 1, nextReviewAt: i <= 2 ? now - day : now + 5 * day, mastered: false };
      }
      for (const id of dueIds) progress[id] = { correct: 1, wrong: 0, consecutiveCorrect: 1, nextReviewAt: now - day, mastered: false };
      const d = new Date();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      localStorage.setItem(
        "hanja-study:state",
        JSON.stringify({
          version: 3,
          settings: { dailyCount: 5, lastGradeLabel: "8급", nickname: "공룡", onboardingCompleted: true, ...settings },
          progress,
          stats: { quizAnswered: 5, daily: { [key]: { answered: 5, correct: 3, wrong: 2 } } },
          streak: { count: 2, lastStudyDate: key },
        }),
      );
    },
    { day: DAY, settings, dueIds },
  );
}

const tabs = (page: Page) => page.getByRole("navigation", { name: "주요 메뉴" });

test.describe("하단 탭", () => {
  test("홈·급수 도전·진도를 오갈 수 있고 지금 위치를 알려준다", async ({ page }) => {
    await page.goto("/");
    await expect(tabs(page).getByRole("link")).toHaveCount(3);
    for (const [name, url] of [["급수 도전", /\/exam$/], ["진도", /\/progress$/], ["홈", /\/$/]] as const) {
      await tabs(page).getByRole("link", { name }).click();
      await expect(page).toHaveURL(url);
      await expect(tabs(page).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    }
  });

  for (const path of ["/study?grade=8급&n=1", "/exam/session?grade=8급&mode=quick", "/onboarding"]) {
    test(`집중하는 화면에는 탭이 없다: ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main button").first()).toBeVisible();
      await expect(tabs(page)).toHaveCount(0);
    });
  }

  test("화면 끝 내용이 탭에 가려지지 않는다", async ({ page }) => {
    await seed(page);
    for (const path of ["/", "/exam", "/progress", "/settings", "/parents"]) {
      await page.goto(path);
      await expect(page.locator("main a, main button").last()).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const last = await page.locator("main a:visible, main button:visible").last().boundingBox();
      const nav = await tabs(page).boundingBox();
      expect(last!.y + last!.height, path).toBeLessThanOrEqual(nav!.y);
    }
  });
});

test.describe("홈", () => {
  test("시작 버튼은 하나이고, 쓸 수 없는 이어하기는 보이지 않는다", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("home-mission-cta")).toBeVisible();
    await expect(page.locator('a[href^="/study"]')).toHaveCount(1);
    await expect(page.getByText("이어하기")).toHaveCount(0);
  });

  test("홈에 보이는 오늘 한자가 실제 학습 카드와 같다", async ({ page }) => {
    await seed(page);
    await page.goto("/");
    await expect(page.getByTestId("home-mission")).toContainText("복습 2자");
    await expect(page.getByTestId("home-mission")).toContainText("새 한자 3자");
    const shown = await page.getByTestId("home-mission-hanja").allTextContents();
    expect(shown).toHaveLength(5);

    await page.getByTestId("home-mission-cta").click();
    const studied: string[] = [];
    for (let i = 0; i < 5; i++) {
      await expect(page.getByText(`${i + 1}/5`)).toBeVisible();
      studied.push((await page.getByTestId("study-hanja").textContent())!);
      await page.getByTestId("study-next").click();
    }
    expect(studied.sort()).toEqual(shown.sort());
  });

  test("미션에 없는 복습만 따로 권하고, 그 급수로 보낸다", async ({ page }) => {
    await seed(page, {}, ["7급-001"]);
    await page.goto("/");
    await expect(page.getByTestId("home-mission")).toContainText("복습 2자");
    await expect(page.getByTestId("home-review")).toContainText("더 복습할 한자 1자");
    await page.getByTestId("home-review").click();
    await expect(page.getByText("7급 · 1/1")).toBeVisible();
  });

  test("급수를 고르면 홈에 머문 채 미션이 바뀌고, 다시 열어도 유지된다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^6급Ⅱ/ }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("home-mission")).toContainText("6급Ⅱ");
    await page.reload();
    await expect(page.getByTestId("home-mission")).toContainText("6급Ⅱ");
  });
});

test.describe("학습 카드", () => {
  test("한자가 120px 이상으로 크다", async ({ page }) => {
    await page.goto("/study?grade=8급&n=1");
    const size = await page.getByTestId("study-hanja").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(120);
  });

  test("작은 화면에서도 뜻을 본 뒤 스크롤 없이 다음을 누를 수 있다", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/study?grade=4급&n=1");
    await page.getByTestId("study-reveal").click();
    await expect(page.getByTestId("study-next")).toBeInViewport({ ratio: 1 });
  });
});

test.describe("보호자 화면", () => {
  test("아이 화면에는 관리용 내용이 없다", async ({ page }) => {
    await seed(page);
    for (const path of ["/", "/progress", "/settings"]) {
      await page.goto(path);
      await expect(page.locator("main a, main button").first()).toBeVisible();
      await expect(page.locator("main"), path).not.toContainText(/내보내기|레거시|텔레그램|캐시|초기화|due|JSON/);
    }
  });

  test("설정에서 들어가 리포트·내보내기·초기화를 쓸 수 있다", async ({ page }) => {
    await seed(page);
    await page.goto("/settings");
    await page.getByRole("link", { name: /보호자/ }).click();
    await expect(page).toHaveURL(/\/parents$/);
    await expect(page.getByRole("link", { name: /주간 리포트/ })).toHaveAttribute("href", "/progress/report");
    await expect(page.getByRole("link", { name: /내보내기/ })).toHaveAttribute("href", "/progress/export");

    await page.getByTestId("settings-reset-open").click();
    await expect(page.getByTestId("settings-reset-confirm")).toBeDisabled();
    await page.getByTestId("settings-reset-ack").check();
    await page.getByTestId("settings-reset-input").fill("RESET");
    await page.getByTestId("settings-reset-confirm").click();
    await expect(page).toHaveURL(/\/$/);
    const left = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("hanja-study:state") || "{}").progress || {}).length);
    expect(left).toBe(0);
  });

  test("주간 리포트 그림이 처음부터 그려져 있다", async ({ page }) => {
    await seed(page);
    await page.goto("/progress/report");
    await expect
      .poll(() => page.locator("canvas").evaluate((c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(c.width / 2, 100, 1, 1).data[3]))
      .toBe(255);
  });
});

test("누르는 곳은 모두 높이 44px 이상이다", async ({ page }) => {
  await seed(page);
  const small: string[] = [];
  for (const path of ["/", "/exam", "/exam/history", "/progress", "/progress/report", "/settings", "/parents", "/about", "/study?grade=8급&n=2"]) {
    await page.goto(path);
    await expect(page.locator("main a, main button").first()).toBeVisible();
    small.push(
      ...(await page.locator("main a:visible, main button:visible, main summary:visible, nav a:visible").evaluateAll(
        (els, path) => els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => `${path} "${e.textContent}" ${e.getBoundingClientRect().height}`),
        path,
      )),
    );
  }
  expect(small).toEqual([]);
});

test("저장된 기록이 있어도 서버 화면과 어긋나지 않는다", async ({ page }) => {
  await seed(page, { lastGradeLabel: "6급" });
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && /hydrat/i.test(m.text()) && errors.push(`${page.url()} ${m.text().slice(0, 200)}`));
  page.on("pageerror", (e) => /hydrat/i.test(e.message) && errors.push(`${page.url()} ${e.message.slice(0, 200)}`));
  for (const path of ["/", "/progress", "/progress/report", "/settings", "/parents"]) {
    await page.goto(path);
    await page.waitForTimeout(400);
  }
  expect(errors).toEqual([]);
});
