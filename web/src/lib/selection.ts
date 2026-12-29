import type { AppState, GradeLabel, KanjiItem } from './types';
import { kanjiByGradeLabel } from './kanji';
import { isDue } from './learningSummary';
import { initialProgress } from './srs';

export type StudyPick = { items: KanjiItem[]; state: AppState };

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

  const picked: KanjiItem[] = [];
  function takeFrom(arr: KanjiItem[]) {
    // shuffle-ish: take random
    while (arr.length && picked.length < n) {
      const i = Math.floor(Math.random() * arr.length);
      picked.push(arr.splice(i, 1)[0]);
    }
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
