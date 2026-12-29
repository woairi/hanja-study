import { ALL_KANJI, GRADE_LABELS, kanjiByGradeLabel } from '../kanji';
import { antonyms, idioms, synonyms } from '@/data/examLexicon';

describe('급수', () => {
  it('쉬운 급수부터 순서대로 나온다', () => {
    expect(GRADE_LABELS).toEqual(['8급', '7급Ⅱ', '7급', '6급Ⅱ', '6급', '5급Ⅱ', '5급', '4급Ⅱ', '4급']);
  });

  it('5급Ⅱ 100자를 포함해 모두 1000자다', () => {
    expect(kanjiByGradeLabel('5급Ⅱ')).toHaveLength(100);
    expect(GRADE_LABELS.flatMap(kanjiByGradeLabel)).toHaveLength(1000);
    expect(new Set(ALL_KANJI.map((k) => k.hanja)).size).toBe(1000);
  });

  it('grade 값의 순서가 급수 순서와 같다', () => {
    const grades = GRADE_LABELS.map((g) => kanjiByGradeLabel(g)[0]?.grade);
    expect(grades).toEqual([8, 7.5, 7, 6.5, 6, 5.5, 5, 4.5, 4]);
  });
});

describe('시험 어휘', () => {
  const known = new Map(ALL_KANJI.map((k) => [k.hanja, k]));
  const rank = (h: string) => GRADE_LABELS.indexOf(known.get(h)!.gradeLabel);

  it('반대어·유의어는 배우는 한자만 쓴다', () => {
    expect([...antonyms, ...synonyms].flatMap((e) => [e.a, e.b]).filter((h) => !known.has(h))).toEqual([]);
  });

  it('사자성어는 네 글자이고 읽기와 글자 수가 같다', () => {
    for (const e of idioms) {
      expect([...e.chars].filter((h) => !known.has(h))).toEqual([]);
      expect([e.chars.length, e.reading.length]).toEqual([4, 4]);
    }
  });

  it('水魚交歡을 수어지교로 읽지 않는다', () => {
    expect(idioms.map((e) => e.chars)).not.toContain('水魚交歡');
  });

  it('5급Ⅱ부터 나오는 사자성어는 5급Ⅱ까지의 한자로만 되어 있다', () => {
    const own = idioms.filter((e) => e.minGrade === '5급Ⅱ');
    expect(own.length).toBeGreaterThanOrEqual(5);
    for (const e of own) expect(Math.max(...[...e.chars].map(rank))).toBe(GRADE_LABELS.indexOf('5급Ⅱ'));
  });
});
