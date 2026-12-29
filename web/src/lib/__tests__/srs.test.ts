import { applyAnswer, initialProgress } from '../srs';

/** 2026-03-02(월) 기준 day일 뒤의 로컬 시각 */
function at(day: number, hour = 0): number {
  return new Date(2026, 2, 2 + day, hour).getTime();
}

describe('SRS applyAnswer', () => {
  test('복습일마다 맞히면 3일 → 7일 → 7일 → 마스터(30일)로 간격이 늘어난다', () => {
    let p = initialProgress(at(0, 16));

    p = applyAnswer(p, true, at(0, 16), { gradeLabel: '8급' });
    expect(p).toMatchObject({ consecutiveCorrect: 1, mastered: false, nextReviewAt: at(3) });

    p = applyAnswer(p, true, at(3, 16), { gradeLabel: '8급' });
    expect(p).toMatchObject({ consecutiveCorrect: 2, mastered: false, nextReviewAt: at(10) });

    p = applyAnswer(p, true, at(10, 16), { gradeLabel: '8급' });
    expect(p).toMatchObject({ consecutiveCorrect: 3, mastered: false, nextReviewAt: at(17) });

    p = applyAnswer(p, true, at(17, 16), { gradeLabel: '8급' });
    expect(p).toMatchObject({ consecutiveCorrect: 4, mastered: true, nextReviewAt: at(47) });
  });

  test('4급/4급Ⅱ는 더 짧은 간격(2일 → 5일 → 5일 → 21일)을 쓴다', () => {
    let p = initialProgress(at(0, 16));

    p = applyAnswer(p, true, at(0, 16), { gradeLabel: '4급' });
    expect(p.nextReviewAt).toBe(at(2));
    p = applyAnswer(p, true, at(2, 16), { gradeLabel: '4급' });
    expect(p.nextReviewAt).toBe(at(7));
    p = applyAnswer(p, true, at(7, 16), { gradeLabel: '4급' });
    expect(p.nextReviewAt).toBe(at(12));
    p = applyAnswer(p, true, at(12, 16), { gradeLabel: '4급' });
    expect(p).toMatchObject({ mastered: true, nextReviewAt: at(33) });
  });

  test('같은 날 여러 번 맞혀도 한 단계만 올라가고 마스터되지 않는다', () => {
    let p = initialProgress(at(0, 16));
    for (let i = 0; i < 6; i++) p = applyAnswer(p, true, at(0, 16) + i * 1000, { gradeLabel: '8급' });

    expect(p).toMatchObject({ correct: 6, consecutiveCorrect: 1, mastered: false, nextReviewAt: at(3) });
  });

  test('틀린 뒤 바로 다시 맞혀도 다음 날 복습은 그대로 남는다', () => {
    let p = initialProgress(at(0, 16));
    p = applyAnswer(p, false, at(0, 16), { gradeLabel: '8급' });
    p = applyAnswer(p, true, at(0, 16) + 1000, { gradeLabel: '8급' });

    expect(p).toMatchObject({ correct: 1, wrong: 1, consecutiveCorrect: 0, nextReviewAt: at(1) });
  });

  test('마스터한 한자를 틀리면 마스터가 풀리고 다음 날 복습한다', () => {
    const prev = { correct: 10, wrong: 0, consecutiveCorrect: 4, nextReviewAt: at(30), mastered: true };
    const next = applyAnswer(prev, false, at(0, 16), { gradeLabel: '8급' });

    expect(next).toMatchObject({ wrong: 1, consecutiveCorrect: 0, mastered: false, nextReviewAt: at(1) });
  });

  test('마스터한 한자를 복습일에 맞히면 마스터를 유지하고 30일 뒤로 미룬다', () => {
    const prev = { correct: 4, wrong: 0, consecutiveCorrect: 4, nextReviewAt: at(0), mastered: true };
    const next = applyAnswer(prev, true, at(0, 16), { gradeLabel: '8급' });

    expect(next).toMatchObject({ mastered: true, nextReviewAt: at(30) });
  });
});
