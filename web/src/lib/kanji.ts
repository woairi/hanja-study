import kanjiData from '@/data/kanji.json';
import type { GradeLabel, KanjiItem } from './types';

export const ALL_KANJI: KanjiItem[] = kanjiData as unknown as KanjiItem[];

/** 쉬운 급수부터. Ⅱ가 붙은 급수가 같은 숫자의 급수보다 쉽다. */
export const GRADE_LABELS: GradeLabel[] = ['8급', '7급Ⅱ', '7급', '6급Ⅱ', '6급', '5급Ⅱ', '5급', '4급Ⅱ', '4급'];

// Precompute grade -> items map once (many screens call this frequently).
const BY_GRADE: Record<GradeLabel, KanjiItem[]> = GRADE_LABELS.reduce(
  (acc, label) => {
    acc[label] = ALL_KANJI.filter((k) => k.gradeLabel === label);
    return acc;
  },
  {} as Record<GradeLabel, KanjiItem[]>
);

export function kanjiByGradeLabel(label: GradeLabel): KanjiItem[] {
  return BY_GRADE[label] || [];
}

export function todayKey(d = new Date()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
