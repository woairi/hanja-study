import { missionParts, pickStudyItems } from '../selection';
import { kanjiByGradeLabel } from '../kanji';
import { defaultState } from '../storage';
import type { AppState, KanjiProgress } from '../types';

const NOW = new Date(2026, 2, 2, 16).getTime();
const DAY = 24 * 60 * 60 * 1000;
const items = kanjiByGradeLabel('8급');

function stateWith(progress: AppState['progress']): AppState {
  return { ...defaultState(), progress };
}

function prog(over: Partial<KanjiProgress>): KanjiProgress {
  return { correct: 1, wrong: 0, consecutiveCorrect: 1, nextReviewAt: NOW + DAY, mastered: false, ...over };
}

describe('pickStudyItems', () => {
  test('복습일이 지난 마스터 한자도 복습에 나온다', () => {
    const st = stateWith({ [items[0].id]: prog({ mastered: true, nextReviewAt: NOW - DAY }) });
    const picked = pickStudyItems('8급', 5, st, NOW, { reviewOnly: true }).items;

    expect(picked.map((k) => k.id)).toEqual([items[0].id]);
  });

  test('복습할 것이 없으면 복습 모드는 빈 목록이다', () => {
    expect(pickStudyItems('8급', 5, stateWith({}), NOW, { reviewOnly: true }).items).toEqual([]);
  });

  test('급수를 모두 마스터해도 일반 학습은 목표만큼 채운다', () => {
    const all = Object.fromEntries(items.map((k) => [k.id, prog({ mastered: true })]));

    expect(pickStudyItems('8급', 5, stateWith(all), NOW).items).toHaveLength(5);
  });

  test('남는 자리는 마스터하지 않은 한자부터 채운다', () => {
    const all = Object.fromEntries(items.map((k, i) => [k.id, prog({ mastered: i !== 7 })]));
    const picked = pickStudyItems('8급', 3, stateWith(all), NOW).items;

    expect(picked.map((k) => k.id)).toContain(items[7].id);
  });

  test('같은 기록으로 같은 날 고르면 항상 같은 카드가 나온다', () => {
    const ids = (t: number) => pickStudyItems('8급', 5, stateWith({}), t).items.map((k) => k.id);
    expect(ids(NOW)).toEqual(ids(NOW + 60_000));
    expect(ids(NOW)).not.toEqual(ids(NOW + DAY));
  });

  test('퀴즈를 풀고 나면 이미 본 한자의 순서가 바뀐다', () => {
    const st = stateWith(Object.fromEntries(items.map((k) => [k.id, prog({})])));
    const ids = (quizAnswered: number) =>
      pickStudyItems('8급', 5, { ...st, stats: { ...st.stats, quizAnswered } }, NOW).items.map((k) => k.id);
    expect(ids(0)).not.toEqual(ids(5));
  });
});

test('missionParts: 복습·새 한자·다시 보기를 실제 카드에서 센다', () => {
  const progress = { [items[0].id]: prog({ nextReviewAt: NOW - DAY }), [items[1].id]: prog({}) };
  expect(missionParts(items.slice(0, 5), progress, NOW)).toEqual(['복습 1자', '새 한자 3자', '다시 보기 1자']);
  expect(missionParts(items.slice(2, 4), progress, NOW)).toEqual(['새 한자 2자']);
});
