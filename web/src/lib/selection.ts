import type { AppState, GradeLabel, KanjiItem } from './types';
import { kanjiByGradeLabel, todayKey } from './kanji';
import { isDue } from './learningSummary';
import { initialProgress } from './srs';

export type StudyPick = { items: KanjiItem[]; state: AppState };

/** 문자열 해시 (FNV-1a) */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // 끝자리만 다른 id도 고르게 섞이도록 한 번 더 섞는다
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * 오늘 공부할 카드. 같은 기록이면 하루 동안 같은 결과가 나온다
 * (홈에 보여 주는 한자와 실제 학습 카드가 같아야 하므로 무작위로 뽑지 않는다).
 */
export function pickStudyItems(
  gradeLabel: GradeLabel,
  n: number,
  state: AppState,
  now: number,
  opts?: { reviewOnly?: boolean }
): StudyPick {
  const all = kanjiByGradeLabel(gradeLabel);

  const due: KanjiItem[] = [];
  const fresh: KanjiItem[] = [];

  for (const k of all) {
    const p = state.progress[k.id];
    if (!p) {
      fresh.push(k);
    } else if (isDue(p, now)) {
      due.push(k);
    }
  }

  const seed = `${todayKey(new Date(now))}|${state.stats?.quizAnswered || 0}|`;
  const picked: KanjiItem[] = [];
  function takeFrom(arr: KanjiItem[]) {
    const shuffled = [...arr].sort((a, b) => hash(seed + a.id) - hash(seed + b.id));
    picked.push(...shuffled.slice(0, Math.max(0, n - picked.length)));
  }

  // Review mode: only due items
  takeFrom(due);
  if (!opts?.reviewOnly) {
    takeFrom(fresh);

    // Fill the rest with not-yet-due items: non-mastered first, then mastered.
    const rest = all.filter((k) => !picked.some((p) => p.id === k.id));
    takeFrom(rest.filter((k) => !state.progress[k.id]?.mastered));
    takeFrom(rest.filter((k) => state.progress[k.id]?.mastered));
  }

  // Ensure all picked have progress initialized
  let nextState = state;
  for (const k of picked) {
    if (!nextState.progress[k.id]) {
      nextState = {
        ...nextState,
        progress: {
          ...nextState.progress,
          [k.id]: initialProgress(now),
        },
      };
    }
  }

  return { items: picked, state: nextState };
}

/** 미션 구성 안내 (예: ["복습 2자", "새 한자 3자"]) */
export function missionParts(items: KanjiItem[], progress: AppState['progress'], now: number): string[] {
  const fresh = items.filter((k) => !progress[k.id]).length;
  const review = items.filter((k) => isDue(progress[k.id], now)).length;
  const again = items.length - fresh - review;
  return [
    review > 0 && `복습 ${review}자`,
    fresh > 0 && `새 한자 ${fresh}자`,
    again > 0 && `다시 보기 ${again}자`,
  ].filter((x): x is string => !!x);
}
