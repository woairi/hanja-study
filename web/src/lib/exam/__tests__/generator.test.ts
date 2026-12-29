import { generateExam, getBlueprint, isPass, examTypeLabel } from '../generator';
import { ALL_KANJI, GRADE_LABELS } from '../../kanji';
import { antonyms, synonyms } from '@/data/examLexicon';
import { addXp, defaultState, recordExamResult, xpProgress } from '../../storage';

describe('exam generator', () => {
  it('8급 빠른 도전 10문항 생성', () => {
    const qs = generateExam('8급', 'quick');
    expect(qs.length).toBe(10);
    for (const q of qs) {
      expect(q.options.length >= 0).toBe(true); // matching은 0개
      if (q.type !== 'matching') {
        expect(q.options.length).toBe(4);
        expect(q.options.some((o) => o.value === q.answer)).toBe(true);
      }
      expect(q.kanjiId).toBeTruthy();
      expect(q.id).toMatch(/^exam-/);
    }
  });

  it('정답이 보기에 반드시 포함 (non-matching)', () => {
    const qs = generateExam('7급', 'full').filter((q) => q.type !== 'matching');
    for (const q of qs) {
      const values = q.options.map((o) => o.value);
      expect(values).toContain(q.answer);
    }
  });

  it('보기에 중복 없음 (non-matching)', () => {
    const qs = generateExam('6급', 'quick').filter((q) => q.type !== 'matching');
    for (const q of qs) {
      const values = q.options.map((o) => o.value);
      const unique = new Set(values);
      expect(unique.size).toBe(values.length);
    }
  });

  it('유형 연습 모드는 지정 유형만', () => {
    const qs = generateExam('8급', 'type_practice', 'radical_strokes');
    expect(qs.length).toBe(10);
    for (const q of qs) {
      expect(q.type).toBe('radical_strokes');
    }
  });

  it('isPass 70% 기준', () => {
    expect(isPass(7, 10, '8급', 'quick')).toBe(true);
    expect(isPass(6, 10, '8급', 'quick')).toBe(false);
  });

  it('examTypeLabel 반환', () => {
    expect(examTypeLabel('read_hanja')).toBe('독음');
    expect(examTypeLabel('radical_strokes')).toBe('부수·획수');
    expect(examTypeLabel('antonym_synonym')).toBe('반대어·유의어');
    expect(examTypeLabel('idiom')).toBe('사자성어');
    expect(examTypeLabel('matching')).toBe('짝짓기');
  });

  it('getBlueprint 급수별 반환', () => {
    const bp = getBlueprint('4급Ⅱ');
    expect(bp.gradeLabel).toBe('4급Ⅱ');
    expect(bp.passScore).toBe(70);
  });

  it('5급Ⅱ 청사진과 전체 문제', () => {
    expect(getBlueprint('5급Ⅱ').gradeLabel).toBe('5급Ⅱ');
    const ids = generateExam('5급Ⅱ', 'full').filter((q) => q.type === 'read_hanja').map((q) => q.kanjiId);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => id.startsWith('5급Ⅱ-'))).toBe(true);
  });

  it('5급Ⅱ 반대어·유의어 연습은 대체 문제 없이 채워진다', () => {
    const qs = generateExam('5급Ⅱ', 'type_practice', 'antonym_synonym');
    expect(qs.map((q) => q.type)).toEqual(Array(10).fill('antonym_synonym'));
  });

  describe('반대어·유의어·사자성어', () => {
    const rank = new Map(ALL_KANJI.map((k) => [k.hanja, GRADE_LABELS.indexOf(k.gradeLabel)]));
    const practice = (g: (typeof GRADE_LABELS)[number], type: 'antonym_synonym' | 'idiom') =>
      Array.from({ length: 30 }, () => generateExam(g, 'type_practice', type)).flat().filter((q) => q.type === type);

    it('아직 배우지 않은 급수의 한자를 묻지 않는다', () => {
      const late = GRADE_LABELS.flatMap((g, i) =>
        [
          ...practice(g, 'antonym_synonym').map((q) => q.prompt + q.answer),
          ...practice(g, 'idiom').map((q) => q.prompt),
        ].filter((s) => [...s].some((h) => rank.get(h)! > i)).map((s) => `${g} ${s}`),
      );
      expect([...new Set(late)]).toEqual([]);
    });

    it('다른 정답이나 문제의 한자가 보기에 섞이지 않는다', () => {
      const bad = GRADE_LABELS.flatMap((g) => practice(g, 'antonym_synonym')).flatMap((q) => {
        const list = q.subtitle!.includes('반대어') ? antonyms : synonyms;
        const partners = list.flatMap((e) => (e.a === q.prompt ? [e.b] : e.b === q.prompt ? [e.a] : []));
        return q.options.filter((o) => o.value !== q.answer && (o.value === q.prompt || partners.includes(o.value)))
          .map((o) => `${q.prompt}: ${q.answer}, ${o.value}`);
      });
      expect([...new Set(bad)]).toEqual([]);
    });

    it('6급Ⅱ부터는 앞 급수의 한자까지 써서 문제를 채운다', () => {
      for (const g of GRADE_LABELS.slice(3)) {
        const qs = generateExam(g, 'type_practice', 'antonym_synonym');
        expect([g, qs.filter((q) => q.type === 'antonym_synonym').length]).toEqual([g, 10]);
      }
    });

    it('사자성어 보기는 서로 다른 실제 읽기와 뜻이다', () => {
      for (const q of practice('8급', 'idiom')) {
        const texts = q.options.map((o) => o.text);
        expect(new Set(texts).size).toBe(4);
        expect(texts.filter((t) => t.endsWith('?') || t === '알 수 없음')).toEqual([]);
      }
    });
  });

  // P1 tests
  it('6급 full에 반대어/유의어/사자성어/짝짓기 포함', () => {
    const qs = generateExam('6급', 'full');
    const types = new Set(qs.map((q) => q.type));
    // 6급 blueprint에 7종 모두 있으므로 대부분 포함
    expect(types.size).toBeGreaterThanOrEqual(4);
  });

  it('antonym_synonym 유형 연습', () => {
    const qs = generateExam('6급', 'type_practice', 'antonym_synonym');
    expect(qs.length).toBe(10);
    for (const q of qs) {
      // antonym_synonym이 부족하면 read_hanja로 대체될 수 있음
      expect(['antonym_synonym', 'read_hanja']).toContain(q.type);
    }
  });

  it('idiom 유형 연습', () => {
    const qs = generateExam('6급', 'type_practice', 'idiom');
    expect(qs.length).toBe(10);
    for (const q of qs) {
      expect(['idiom', 'meaning_reading']).toContain(q.type);
    }
  });

  it('matching 문항에 matchPairs 포함', () => {
    const qs = generateExam('6급', 'type_practice', 'matching');
    expect(qs.length).toBe(10);
    for (const q of qs) {
      expect(q.type).toBe('matching');
      expect(q.matchPairs).toBeDefined();
      expect(q.matchPairs!.length).toBe(4);
    }
  });
});

describe('exam XP & history', () => {
  it('recordExamResult XP 부여 + 이력 추가', () => {
    let st = defaultState();
    st = recordExamResult(st, {
      grade: '8급', mode: 'quick', score: 8, total: 10, passed: true, finishedAt: Date.now(),
    });

    expect(st.examHistory.length).toBe(1);
    expect(st.examHistory[0].passed).toBe(true);
    expect(st.gamification.xpTotal).toBe(8 * 2 + 30); // 16 + 30 = 46
    expect(st.gamification.examClearCount).toBe(1);
    expect(st.gamification.badges).toContain('8급');
  });

  it('불합격 시 뱃지 미부여 + XP는 정답분만', () => {
    let st = defaultState();
    st = recordExamResult(st, {
      grade: '7급', mode: 'quick', score: 3, total: 10, passed: false, finishedAt: Date.now(),
    });

    expect(st.gamification.xpTotal).toBe(3 * 2); // 6
    expect(st.gamification.examClearCount).toBe(0);
    expect(st.gamification.badges).not.toContain('7급');
  });

  it('빠른·실전 도전만 합격이 있고 유형 훈련은 만점이어도 합격이 아니다', () => {
    expect(isPass(10, 10, '8급', 'quick')).toBe(true);
    expect(isPass(35, 50, '8급', 'full')).toBe(true);
    expect(isPass(10, 10, '8급', 'type_practice')).toBe(false);
  });

  it('addXp는 다른 보상 기록을 두고 XP와 레벨만 올린다', () => {
    const st = defaultState();
    st.gamification = { xpTotal: 95, level: 1, examClearCount: 2, badges: ['8급'] };
    expect(addXp(st, 40).gamification).toEqual({ xpTotal: 135, level: 2, examClearCount: 2, badges: ['8급'] });
  });

  it('xpProgress 레벨 계산', () => {
    expect(xpProgress(0)).toEqual({ level: 1, current: 0, needed: 100, pct: 0 });
    expect(xpProgress(150)).toEqual({ level: 2, current: 50, needed: 100, pct: 50 });
    expect(xpProgress(300)).toEqual({ level: 4, current: 0, needed: 100, pct: 0 });
  });

  it('이력 최대 50건 유지', () => {
    let st = defaultState();
    for (let i = 0; i < 55; i++) {
      st = recordExamResult(st, {
        grade: '8급', mode: 'quick', score: 5, total: 10, passed: false, finishedAt: Date.now() + i,
      });
    }
    expect(st.examHistory.length).toBe(50);
  });
});
