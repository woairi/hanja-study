'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import ClientOnly from '@/components/ClientOnly';
import Modal from '@/components/Modal';
import StickerBadge, { type Badge } from '@/components/StickerBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { MiniBarChart } from '@/components/ui/MiniBarChart';
import { StateCard } from '@/components/ui/StateCard';
import { GRADE_LABELS, kanjiByGradeLabel, todayKey } from '@/lib/kanji';
import { getWeakTop, gradeStats, periodSummary, reviewTarget } from '@/lib/learningSummary';
import { loadState } from '@/lib/storage';
import type { AppState, GradeLabel } from '@/lib/types';

export default function ProgressPage() {
  return (
    <ClientOnly>
      <Progress />
    </ClientOnly>
  );
}

function Progress() {
  const [st] = useState(loadState);
  const [now] = useState(() => Date.now());
  const [days, setDays] = useState<7 | 30>(7);

  const review = useMemo(() => reviewTarget(st.progress, now), [st, now]);
  const summary = useMemo(() => periodSummary(st.stats, now, days), [st, now, days]);
  const daily = useMemo(() => dailyBars(st.stats, now, days), [st, now, days]);
  const started = useMemo(
    () =>
      GRADE_LABELS.map((label) => ({ label, ...gradeStats(kanjiByGradeLabel(label), st.progress, now) })).filter(
        (g) => g.seen > 0,
      ),
    [st, now],
  );

  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="text-2xl font-extrabold tracking-tight">진도</h1>

      <Card className="mt-3 flex items-center justify-between gap-3 p-4">
        {review.total > 0 ? (
          <>
            <div>
              <div className="text-lg font-extrabold">복습할 한자 {review.total}자</div>
              <div className="text-sm text-muted">{review.grade}부터 시작해.</div>
            </div>
            <Link
              href={`/study?grade=${encodeURIComponent(review.grade)}&n=${Math.min(10, st.settings.dailyCount)}&review=1`}
              data-testid="progress-review-start"
              className="btn btn-primary focus-ring inline-flex shrink-0 items-center justify-center"
            >
              복습 시작
            </Link>
          </>
        ) : (
          <div>
            <div className="text-lg font-extrabold">지금은 복습할 게 없어 🎉</div>
            <div className="text-sm text-muted">복습할 때가 되면 여기에 알려줄게.</div>
          </div>
        )}
      </Card>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">공부한 기록</h2>
          <div className="flex gap-2">
            {([7, 30] as const).map((d) => (
              <Button key={d} variant={days === d ? 'primary' : 'ghost'} size="sm" aria-pressed={days === d} onClick={() => setDays(d)}>
                {d === 7 ? '일주일' : '한 달'}
              </Button>
            ))}
          </div>
        </div>

        {st.stats.quizAnswered === 0 && summary.answered === 0 ? (
          <StateCard
            className="mt-2"
            icon="🌱"
            title="아직 푼 문제가 없어"
            description="오늘의 미션을 하고 퀴즈를 풀면 여기에 기록이 쌓여."
            actions={[{ label: '홈에서 시작하기', href: '/', variant: 'primary', testId: 'progress-empty-start' }]}
          />
        ) : (
          <Card className="mt-2 p-4">
            <dl className="grid grid-cols-3 text-center">
              <Stat label="공부한 날" value={`${summary.studyDays}일`} />
              <Stat label="푼 문제" value={`${summary.answered}개`} />
              <Stat label="맞힌 비율" value={summary.acc === null ? '-' : `${summary.acc}%`} />
            </dl>
            {summary.answered > 0 && (
              <div className="mt-4">
                <h3 className="mb-1 text-sm font-bold text-muted">날마다 푼 문제</h3>
                <MiniBarChart data={daily} height={64} />
              </div>
            )}
          </Card>
        )}
      </section>

      <Badges st={st} />

      <section className="mt-6">
        <h2 className="text-lg font-extrabold">급수별 진도</h2>
        <div className="mt-2 space-y-2">
          {started.length === 0 && <p className="text-sm text-muted">공부를 시작한 급수가 여기에 나와.</p>}
          {started.map((g) => (
            <GradeRow key={g.label} {...g} st={st} />
          ))}
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-extrabold">{value}</dd>
    </div>
  );
}

function dailyBars(stats: AppState['stats'], now: number, days: 7 | 30) {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (days - 1 - i));
    return {
      label: days === 7 ? '일월화수목금토'[d.getDay()] : `${d.getDate()}`,
      value: stats.daily?.[todayKey(d)]?.answered || 0,
      highlight: i === days - 1,
    };
  });
}

const BADGE_DESC: Record<string, string> = {
  first: '첫 한자를 공부하면 받아. 시작이 반이야!',
  streak3: '3일 연속으로 공부하면 받아. 꾸준함이 실력이야!',
  streak7: '7일 연속으로 공부하면 받아. 공룡처럼 강해져!',
  quiz50: '퀴즈를 50문제 풀면 받아. 실력이 쑥쑥!',
};

function Badges({ st }: { st: AppState }) {
  const [open, setOpen] = useState<Badge | null>(null);
  const badges: Badge[] = [
    { id: 'first', label: '첫 공부', emoji: '🦖', achieved: Object.keys(st.progress).length > 0 },
    { id: 'streak3', label: '연속 3일', emoji: '⭐', achieved: st.streak.count >= 3 },
    { id: 'streak7', label: '연속 7일', emoji: '🌈', achieved: st.streak.count >= 7 },
    { id: 'quiz50', label: '퀴즈 50문제', emoji: '🏅', achieved: st.stats.quizAnswered >= 50 },
  ];
  const examBadges = st.gamification?.badges || [];

  return (
    <section className="mt-6">
      <h2 className="text-lg font-extrabold">뱃지</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {badges.map((b) => (
          <StickerBadge key={b.id} badge={b} onClick={setOpen} />
        ))}
        {examBadges.map((g) => (
          <span key={g} className="flex min-h-11 items-center rounded-2xl bg-warn px-3 text-sm font-extrabold text-warn-text">
            🏆 {g} 합격
          </span>
        ))}
      </div>
      <Modal open={!!open} title={open ? `${open.emoji} ${open.label}` : ''} onClose={() => setOpen(null)}>
        <p>{open ? BADGE_DESC[open.id] : ''}</p>
        <p className={`mt-2 font-extrabold ${open?.achieved ? 'text-good-text' : 'text-muted'}`}>
          {open?.achieved ? '받았어!' : '아직 못 받았어'}
        </p>
      </Modal>
    </section>
  );
}

function GradeRow(props: { label: GradeLabel; total: number; seen: number; mastered: number; pct: number; st: AppState }) {
  const { label, total, seen, mastered, pct, st } = props;

  const weak = useMemo(() => {
    const byId = new Map(kanjiByGradeLabel(label).map((k) => [k.id, k] as const));
    const own = Object.fromEntries(Object.entries(st.progress).filter(([id, p]) => byId.has(id) && p.wrong > 0));
    return getWeakTop(own, 3).map((w) => ({ ...w, k: byId.get(w.id)! }));
  }, [label, st]);

  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-lg font-extrabold">{label}</h3>
        <span className="text-sm text-muted">
          {total}자 중 {seen}자 배움, {mastered}자 마스터
        </span>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded bg-track">
        <div className="h-3 rounded bg-fill" style={{ width: `${pct}%` }} />
      </div>

      {weak.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-bold text-muted">자주 틀리는 한자</h4>
          <ul className="mt-1 space-y-1">
            {weak.map(({ k, wrong }) => (
              <li key={k.id} className="flex items-baseline gap-2">
                <span className="text-2xl font-bold">{k.hanja}</span>
                <span className="font-semibold">
                  {k.meaning} {k.reading}
                </span>
                <span className="ml-auto text-sm text-muted">{wrong}번 틀림</span>
              </li>
            ))}
          </ul>
          <Link
            href={`/study?grade=${encodeURIComponent(label)}&n=${weak.length}&focus=weak`}
            className="btn btn-ghost focus-ring mt-3 flex w-full items-center justify-center"
            onClick={() => window.sessionStorage.setItem('hanja-study:focus', JSON.stringify(weak.map((w) => w.id)))}
          >
            이 한자들 다시 보기
          </Link>
        </div>
      )}
    </Card>
  );
}
