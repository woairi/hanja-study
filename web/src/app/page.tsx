'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import ClientOnly from '@/components/ClientOnly';
import Dino from '@/components/Dino';
import HanjaBox from '@/components/HanjaBox';
import { Card } from '@/components/ui/Card';
import { homeGreeting } from '@/lib/copy';
import { GRADE_LABELS, kanjiByGradeLabel, todayKey } from '@/lib/kanji';
import { gradeStats, reviewTarget } from '@/lib/learningSummary';
import { missionParts, pickStudyItems } from '@/lib/selection';
import { loadLastSession } from '@/lib/session';
import { loadState, saveState, xpProgress } from '@/lib/storage';
import { logEvent } from '@/lib/telemetry';
import type { GradeLabel } from '@/lib/types';

export default function HomePage() {
  return (
    <ClientOnly>
      <Home />
    </ClientOnly>
  );
}

function Home() {
  const [st, setSt] = useState(loadState);
  const [now] = useState(() => Date.now());
  const [lastSession] = useState(loadLastSession);

  const { nickname, dailyCount, onboardingCompleted } = st.settings;
  const grade = (st.settings.lastGradeLabel as GradeLabel) || '8급';
  const mastered = Object.values(st.progress).filter((p) => p?.mastered).length;
  const isNew = Object.keys(st.progress).length === 0;

  const mission = useMemo(() => {
    const { items } = pickStudyItems(grade, dailyCount, st, now);
    return {
      items,
      parts: missionParts(items, st.progress, now),
      href: `/study?grade=${encodeURIComponent(grade)}&n=${dailyCount}`,
    };
  }, [st, grade, dailyCount, now]);

  // 미션에 이미 들어간 복습은 따로 권하지 않는다
  const review = useMemo(() => {
    const inMission = new Set(mission.items.map((k) => k.id));
    return reviewTarget(Object.fromEntries(Object.entries(st.progress).filter(([id]) => !inMission.has(id))), now);
  }, [st, now, mission]);

  const grades = useMemo(
    () => GRADE_LABELS.map((label) => ({ label, ...gradeStats(kanjiByGradeLabel(label), st.progress, now) })),
    [st, now],
  );

  function chooseGrade(label: GradeLabel) {
    const next = { ...st, settings: { ...st.settings, lastGradeLabel: label } };
    saveState(next);
    setSt(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <main className="mx-auto max-w-md space-y-3 p-4">
      <header>
        <div className="flex items-center justify-between gap-3">
          <h1 className="min-w-0 truncate text-2xl font-extrabold tracking-tight">
            {nickname ? `${nickname}의 한자 공부` : '한자 공부'} <Dino />
          </h1>
          <Link href="/settings" aria-label="설정" className="tap focus-ring shrink-0 justify-center rounded-full text-2xl">
            ⚙️
          </Link>
        </div>
        {!isNew && (
          <>
            <p className="text-sm font-semibold text-accent-text">{homeGreeting(st.streak.count, mastered, todayKey())}</p>
            <div className="mt-2 flex gap-2 text-sm font-bold text-muted">
              <span className="rounded-full bg-panel px-3 py-1">🔥 연속 {st.streak.count}일</span>
              <span className="rounded-full bg-panel px-3 py-1">⭐ 레벨 {xpProgress(st.gamification?.xpTotal || 0).level}</span>
            </div>
          </>
        )}
      </header>

      <Card className="p-4" data-testid="home-mission">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-extrabold">오늘의 미션</h2>
          <span className="font-extrabold text-accent-text">{grade}</span>
        </div>
        <p className="mt-1 text-sm text-muted">{mission.parts.join(', ')}</p>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {mission.items.map((k) => (
            <HanjaBox key={k.id} hanja={k.hanja} testId="home-mission-hanja" />
          ))}
        </div>
        <Link
          href={mission.href}
          className="btn btn-primary focus-ring mt-4 flex w-full items-center justify-center text-lg"
          data-testid="home-mission-cta"
          onClick={() => logEvent('home_primary_click', { href: mission.href })}
        >
          {isNew ? '첫 미션 시작' : '미션 시작'}
        </Link>
      </Card>

      {lastSession && (
        <RowLink
          href="/resume"
          testId="home-resume-cta"
          title="이어하기"
          detail={`${lastSession.gradeLabel} ${lastSession.mode === 'study' ? '학습' : '퀴즈'}, 하던 곳부터`}
          onClick={() => logEvent('home_secondary_click', { kind: 'continue', href: '/resume' })}
        />
      )}
      {review.total > 0 && (
        <RowLink
          href={`/study?grade=${encodeURIComponent(review.grade)}&n=${Math.min(10, dailyCount)}&review=1`}
          testId="home-review"
          title={`더 복습할 한자 ${review.total}자`}
          detail={`${review.grade}, 잊기 전에 한 번 더!`}
          onClick={() => logEvent('home_secondary_click', { kind: 'review' })}
        />
      )}
      {!onboardingCompleted && (
        <RowLink
          href="/onboarding"
          title="처음 설정"
          detail="이름과 하루 목표를 정해 볼까?"
          onClick={() => logEvent('home_onboarding_click', { from: 'home_banner' })}
        />
      )}

      <section>
        <h2 className="mt-5 text-lg font-extrabold">급수 고르기</h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {grades.map((g) => (
            <button
              key={g.label}
              type="button"
              aria-pressed={g.label === grade}
              onClick={() => chooseGrade(g.label)}
              className={`focus-ring rounded-2xl border-2 p-3 text-left ${
                g.label === grade ? 'border-pick-line bg-pick' : 'border-line bg-panel-strong'
              }`}
            >
              <span className="flex items-center justify-between">
                <span className="font-extrabold">{g.label}</span>
                <span aria-hidden>{growth(g.seen, g.pct)}</span>
              </span>
              <span className="mt-2 block h-2 overflow-hidden rounded bg-track">
                <span className="block h-2 rounded bg-fill" style={{ width: `${g.pct}%` }} />
              </span>
              <span className="mt-1 block text-xs text-muted">
                {g.mastered}/{g.total}자
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">한자를 마스터하면 알이 공룡으로 자라!</p>
      </section>
    </main>
  );
}

function RowLink(props: { href: string; title: string; detail: string; testId?: string; onClick?: () => void }) {
  return (
    <Link
      href={props.href}
      data-testid={props.testId}
      onClick={props.onClick}
      className="card focus-ring flex items-center justify-between gap-3 px-4 py-3"
    >
      <span className="min-w-0">
        <span className="block font-extrabold">{props.title}</span>
        <span className="block text-sm text-muted">{props.detail}</span>
      </span>
      <span aria-hidden className="text-muted">
        ▶
      </span>
    </Link>
  );
}

/** 급수마다 마스터한 만큼 알이 공룡으로 자란다 */
function growth(seen: number, pct: number): string {
  if (pct >= 100) return '🦖';
  if (pct >= 50) return '🦕';
  if (seen > 0) return '🐣';
  return '🥚';
}
