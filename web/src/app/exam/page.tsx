'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { GRADE_LABELS } from '@/lib/kanji';
import { getBlueprint, type ExamMode, type ExamType, examTypeLabel } from '@/lib/exam/generator';
import type { GradeLabel } from '@/lib/types';

const EXAM_TYPES: ExamType[] = ['read_hanja', 'meaning_reading', 'write_hanja', 'radical_strokes', 'antonym_synonym', 'idiom', 'matching'];

export default function ExamHomePage() {
  const [grade, setGrade] = useState<GradeLabel>('8급');
  const [mode, setMode] = useState<ExamMode>('quick');
  const [typeFilter, setTypeFilter] = useState<ExamType | null>(null);

  const bp = useMemo(() => getBlueprint(grade), [grade]);

  const questionCount = mode === 'quick' ? bp.quickCount : mode === 'full' ? bp.questionCount : 10;

  const href = useMemo(() => {
    const params = new URLSearchParams({ grade, mode });
    if (mode === 'type_practice' && typeFilter) {
      params.set('type', typeFilter);
    }
    return `/exam/session?${params.toString()}`;
  }, [grade, mode, typeFilter]);

  return (
    <main className="mx-auto max-w-md p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">급수 도전</h1>
        <Link className="tap text-link underline" href="/exam/history">
          도전 이력
        </Link>
      </div>
      <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
        실제 시험과 같은 유형으로 실력을 확인해봐!
      </p>

      {/* 급수 선택 */}
      <Card className="mt-4 p-4">
        <div className="text-sm font-extrabold">1. 급수 선택</div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {GRADE_LABELS.map((g) => (
            <button
              key={g}
              className={`focus-ring min-h-11 rounded-xl border-2 border-line px-3 py-2 text-base font-extrabold transition-colors ${
                grade === g ? 'text-white' : ''
              }`}
              style={{
                background: grade === g ? 'var(--fill)' : 'var(--panel-strong)',
                color: grade === g ? 'white' : 'var(--text)',
              }}
              onClick={() => setGrade(g)}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>
          합격 기준: {bp.passScore}점 이상
        </div>
      </Card>

      {/* 도전 방식 */}
      <Card className="mt-3 p-4">
        <div className="text-sm font-extrabold">2. 도전 방식</div>
        <div className="mt-2 space-y-2">
          {([
            { value: 'quick' as const, emoji: '⚡', label: '빠른 도전', desc: `${bp.quickCount}문항 · 약 5분` },
            { value: 'full' as const, emoji: '📝', label: '실전 도전', desc: `${bp.questionCount}문항 · 실제 시험과 동일` },
            { value: 'type_practice' as const, emoji: '🎯', label: '유형 훈련', desc: '원하는 유형만 집중 연습' },
          ]).map((opt) => (
            <button
              key={opt.value}
              aria-pressed={mode === opt.value}
              className={`focus-ring w-full rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                mode === opt.value ? 'border-pick-line' : 'border-line'
              }`}
              style={{
                background: mode === opt.value ? 'var(--tint)' : 'var(--panel-strong)',
              }}
              onClick={() => setMode(opt.value)}
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">{opt.emoji}</span>
                <div>
                  <div className="text-sm font-extrabold">{opt.label}</div>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>{opt.desc}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* 유형 훈련 선택 */}
      {mode === 'type_practice' && (
        <Card className="mt-3 p-4">
          <div className="text-sm font-extrabold">3. 유형 선택</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAM_TYPES.map((t) => (
              <button
                key={t}
                className={`focus-ring min-h-11 rounded-xl border-2 border-line px-3 py-2 text-base font-extrabold transition-colors ${
                  typeFilter === t ? 'text-white' : ''
                }`}
                style={{
                  background: typeFilter === t ? 'var(--fill)' : 'var(--panel-strong)',
                  color: typeFilter === t ? 'white' : 'var(--text)',
                }}
                onClick={() => setTypeFilter(t)}
              >
                {examTypeLabel(t)}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* 요약 + 시작 */}
      <Card className="mt-3 p-4 text-center">
        <div className="font-bold">
          {grade} {mode === 'quick' ? '빠른 도전' : mode === 'full' ? '실전 도전' : `유형 훈련 (${typeFilter ? examTypeLabel(typeFilter) : '유형을 골라줘'})`}, {questionCount}문항
        </div>
        <Link
          href={href}
          className={`btn btn-primary focus-ring mt-3 flex w-full items-center justify-center text-lg ${
            mode === 'type_practice' && !typeFilter ? 'pointer-events-none opacity-50' : ''
          }`}
        >
          도전 시작!
        </Link>
      </Card>
    </main>
  );
}
