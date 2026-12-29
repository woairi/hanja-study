import { weakScore, isDue, getWeakTop, reviewTarget } from '../learningSummary';
import { kanjiByGradeLabel } from '../kanji';
import type { AppState } from '../types';

describe('learningSummary', () => {
  describe('weakScore', () => {
    it('오답 많을수록 높은 점수', () => {
      expect(weakScore(5, 1)).toBeGreaterThan(weakScore(1, 5));
    });
    it('동일 오답/정답이면 1', () => {
      expect(weakScore(3, 3)).toBe(1);
    });
  });

  describe('isDue', () => {
    it('마스터 안 됐고 시간 지나면 true', () => {
      expect(isDue({ mastered: false, nextReviewAt: 100 }, 200)).toBe(true);
    });
    it('마스터했어도 복습일이 지나면 true', () => {
      expect(isDue({ mastered: true, nextReviewAt: 100 }, 200)).toBe(true);
    });
    it('아직 시간 안 됐으면 false', () => {
      expect(isDue({ mastered: false, nextReviewAt: 300 }, 200)).toBe(false);
    });
  });

  describe('getWeakTop', () => {
    it('오답 비율 높은 순으로 정렬', () => {
      const progress: AppState['progress'] = {
        a: { wrong: 5, correct: 1, consecutiveCorrect: 0, mastered: false, nextReviewAt: 0 },
        b: { wrong: 1, correct: 5, consecutiveCorrect: 0, mastered: false, nextReviewAt: 0 },
        c: { wrong: 3, correct: 1, consecutiveCorrect: 0, mastered: false, nextReviewAt: 0 },
      };
      const result = getWeakTop(progress, 3);
      expect(result[0].id).toBe('a');
      expect(result[1].id).toBe('c');
      expect(result[2].id).toBe('b');
    });
  });

  describe('reviewTarget', () => {
    const due = { wrong: 0, correct: 0, consecutiveCorrect: 0, mastered: false, nextReviewAt: 100 };
    it('모든 급수의 복습 대기를 세고 가장 많은 급수를 고른다', () => {
      const [a] = kanjiByGradeLabel('8급');
      const [b, c, d] = kanjiByGradeLabel('6급');
      const progress = { [a.id]: due, [b.id]: due, [c.id]: due, [d.id]: { ...due, nextReviewAt: 300 } };
      expect(reviewTarget(progress, 200)).toEqual({ total: 3, grade: '6급' });
    });
    it('복습할 것이 없으면 0개다', () => {
      expect(reviewTarget({}, 200)).toEqual({ total: 0, grade: '8급' });
    });
  });
});
