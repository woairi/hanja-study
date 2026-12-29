import type { KanjiProgress } from './types';

export function initialProgress(now: number): KanjiProgress {
  return {
    correct: 0,
    wrong: 0,
    consecutiveCorrect: 0,
    nextReviewAt: now,
    mastered: false,
  };
}

/** now 기준 days일 뒤, 그날이 시작되는 시각(로컬 자정). 하루 중 언제 공부해도 복습일이 밀리지 않는다. */
function startOfDayAfter(now: number, days: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

/**
 * 답 1개를 복습 일정에 반영한다.
 * - 오답: 다음 날 다시 복습
 * - 정답: 복습일이 됐을 때만 단계가 오른다. 복습일 전 정답은 횟수만 센다.
 *   (같은 날 반복해서 맞혀 바로 마스터되거나, 틀린 직후 다시 맞혀 복습이 밀리는 것을 막는다)
 */
export function applyAnswer(
  prev: KanjiProgress,
  isCorrect: boolean,
  now: number,
  opts?: { gradeLabel?: string }
): KanjiProgress {
  let correct = prev.correct;
  let wrong = prev.wrong;
  let consecutiveCorrect = prev.consecutiveCorrect;
  let nextReviewAt = prev.nextReviewAt;
  let mastered = !!prev.mastered;

  const isHard = opts?.gradeLabel === '4급' || opts?.gradeLabel === '4급Ⅱ';

  // 복습 간격(일)
  const d1 = 1;
  const d2 = isHard ? 2 : 3;
  const d3 = isHard ? 5 : 7;
  const dMaster = isHard ? 21 : 30;

  if (isCorrect) {
    correct += 1;
    if (now >= prev.nextReviewAt) {
      consecutiveCorrect += 1;
      if (consecutiveCorrect >= 4) {
        mastered = true;
        nextReviewAt = startOfDayAfter(now, dMaster);
      } else if (consecutiveCorrect >= 2) {
        nextReviewAt = startOfDayAfter(now, d3);
      } else {
        nextReviewAt = startOfDayAfter(now, d2);
      }
    }
  } else {
    wrong += 1;
    consecutiveCorrect = 0;
    mastered = false;
    nextReviewAt = startOfDayAfter(now, d1);
  }

  return { correct, wrong, consecutiveCorrect, nextReviewAt, mastered };
}
