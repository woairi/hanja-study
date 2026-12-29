'use client';

import { GRADE_LABELS, kanjiByGradeLabel } from './kanji';
import type { AppState, GradeLabel, KanjiItem } from './types';

/** 약점 점수: 오답 비율 (높을수록 약함) */
export function weakScore(wrong: number, correct: number): number {
  return (wrong + 1) / (correct + 1);
}

/** 복습 대기 여부 (마스터한 한자도 복습일이 지나면 다시 나온다) */
export function isDue(p: { mastered?: boolean; nextReviewAt: number } | undefined, now: number): boolean {
  return !!p && p.nextReviewAt <= now;
}

export type WeakItem = {
  id: string;
  score: number;
  wrong: number;
  correct: number;
};

/** 취약 TOP N (오답 기반) */
export function getWeakTop(progress: AppState['progress'], limit = 10): WeakItem[] {
  return Object.entries(progress)
    .map(([id, p]) => ({
      id,
      score: weakScore(p.wrong, p.correct),
      wrong: p.wrong,
      correct: p.correct,
    }))
    .filter((w) => w.wrong + w.correct > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export type DueItem = {
  id: string;
  wrong: number;
  correct: number;
  nextReviewAt: number;
};

/** 복습 대기 TOP N */
export function getDueTop(progress: AppState['progress'], now: number, limit = 10): DueItem[] {
  return Object.entries(progress)
    .filter(([, p]) => isDue(p, now))
    .map(([id, p]) => ({
      id,
      wrong: p.wrong,
      correct: p.correct,
      nextReviewAt: p.nextReviewAt,
    }))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
    .slice(0, limit);
}

/** 복습 대기 총 개수와, 가장 많이 쌓인 급수 */
export function reviewTarget(progress: AppState['progress'], now: number): { total: number; grade: GradeLabel } {
  let total = 0;
  let best: { grade: GradeLabel; due: number } = { grade: GRADE_LABELS[0], due: 0 };
  for (const grade of GRADE_LABELS) {
    const due = kanjiByGradeLabel(grade).filter((k) => isDue(progress[k.id], now)).length;
    total += due;
    if (due > best.due) best = { grade, due };
  }
  return { total, grade: best.grade };
}

/** 급수별 진도 통계 */
export function gradeStats(
  items: KanjiItem[],
  progress: AppState['progress'],
  now: number,
) {
  const seen = items.filter((k) => !!progress[k.id]).length;
  const mastered = items.filter((k) => progress[k.id]?.mastered).length;
  const due = items.filter((k) => {
    return isDue(progress[k.id], now);
  }).length;
  const pct = items.length > 0 ? Math.round((mastered / items.length) * 100) : 0;
  return { total: items.length, seen, mastered, due, pct };
}

/** 기간별 학습 요약 (주간/월간) */
export function periodSummary(
  stats: AppState['stats'],
  now: number,
  days: number,
) {
  const keys: string[] = [];
  const d = new Date(now);
  for (let i = 0; i < days; i++) {
    const x = new Date(d);
    x.setDate(d.getDate() - i);
    const yyyy = x.getFullYear();
    const mm = String(x.getMonth() + 1).padStart(2, '0');
    const dd = String(x.getDate()).padStart(2, '0');
    keys.push(`${yyyy}-${mm}-${dd}`);
  }

  let answered = 0;
  let correct = 0;
  let wrong = 0;
  let studyDays = 0;

  for (const k of keys) {
    const day = stats.daily?.[k];
    if (!day) continue;
    answered += day.answered || 0;
    correct += day.correct || 0;
    wrong += day.wrong || 0;
    if ((day.answered || 0) > 0) studyDays += 1;
  }

  const acc = answered > 0 ? Math.round((correct / answered) * 100) : null;

  return { days, studyDays, answered, correct, wrong, acc };
}
