'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import ClientOnly from '@/components/ClientOnly';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { GRADE_LABELS } from '@/lib/kanji';
import { loadState, saveState } from '@/lib/storage';
import { useTheme, type ThemeMode } from '@/lib/useTheme';
import { isMuted, setMuted } from '@/lib/feedback';
import type { GradeLabel } from '@/lib/types';

const DAILY_CHOICES: Array<5 | 10 | 15> = [5, 10, 15];

export default function SettingsPage() {
  return (
    <ClientOnly>
      <Settings />
    </ClientOnly>
  );
}

function Settings() {
  const [initial] = useState(() => loadState().settings);
  const [nickname, setNickname] = useState(initial.nickname || '');
  const [dailyCount, setDailyCount] = useState<5 | 10 | 15>(initial.dailyCount || 5);
  const [lastGrade, setLastGrade] = useState<GradeLabel>((initial.lastGradeLabel as GradeLabel) || '8급');

  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!savedToast) return;
    const t = window.setTimeout(() => setSavedToast(false), 1400);
    return () => window.clearTimeout(t);
  }, [savedToast]);

  function save() {
    setError(null);
    const trimmed = nickname.trim();

    if (trimmed.length > 12) {
      setError('닉네임이 조금 길어. 12글자 안으로 줄여볼까?');
      return;
    }

    const st = loadState();
    const next = {
      ...st,
      settings: {
        ...st.settings,
        nickname: trimmed,
        dailyCount,
        lastGradeLabel: lastGrade,
      },
    };

    saveState(next);
    setSavedToast(true);
  }

  const { mode: themeMode, setTheme } = useTheme();
  const [muted, setMutedState] = useState(false);

  useEffect(() => {
    setMutedState(isMuted());
  }, []);

  const THEME_OPTIONS: { value: ThemeMode; label: string; emoji: string }[] = [
    { value: 'system', label: '자동', emoji: '🖥️' },
    { value: 'light', label: '밝게', emoji: '☀️' },
    { value: 'dark', label: '어둡게', emoji: '🌙' },
  ];

  return (
    <main className="mx-auto max-w-md p-4">
      <Link className="tap text-link underline" href="/">
        ← 홈
      </Link>
      <h1 className="mb-3 text-2xl font-extrabold tracking-tight">설정</h1>

      {error && (
        <Card className="mb-3 p-3" style={{ borderColor: 'var(--bad-line)' }}>
          <div className="text-sm font-extrabold" style={{ color: 'var(--bad-text)' }}>
            {error}
          </div>
        </Card>
      )}

      <Card className="p-4">
        <h2 className="text-lg font-extrabold">기본 설정</h2>

        <div className="mt-4">
          <div className="text-sm font-bold text-muted">
            닉네임
          </div>
          <input
            className="focus-ring mt-2 w-full rounded-2xl border-2 px-3 py-3 text-base font-extrabold"
            style={{ borderColor: 'var(--line)', background: 'var(--panel-strong)' }}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="예: 공룡"
            inputMode="text"
            maxLength={20}
            aria-label="닉네임"
          />
        </div>

        <div className="mt-4">
          <div className="text-sm font-bold text-muted">
            하루 목표
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {DAILY_CHOICES.map((n) => (
              <Button
                key={n}
                variant={dailyCount === n ? 'primary' : 'ghost'}
                className="w-full"
                data-testid={`settings-daily-${n}`}
                onClick={() => setDailyCount(n)}
              >
                {n}자
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <div className="text-sm font-bold text-muted">
            급수
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {GRADE_LABELS.map((g) => (
              <Button key={g} variant={lastGrade === g ? 'primary' : 'ghost'} className="w-full" onClick={() => setLastGrade(g)}>
                {g}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <div className="text-sm text-muted" role="status">
            {savedToast ? '저장했어!' : ' '}
          </div>
          <Button onClick={save} data-testid="settings-save">저장</Button>
        </div>
      </Card>

      <Card className="mt-3 p-4">
        <h2 className="text-lg font-extrabold">화면 테마</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map((t) => (
            <Button
              key={t.value}
              variant={themeMode === t.value ? 'primary' : 'ghost'}
              className="w-full"
              data-testid={`settings-theme-${t.value}`}
              onClick={() => setTheme(t.value)}
            >
              {t.emoji} {t.label}
            </Button>
          ))}
        </div>

        <div className="mt-4">
          <div className="text-sm font-bold text-muted">
            효과음
          </div>
          <div className="mt-2">
            <Button
              variant={muted ? 'ghost' : 'primary'}
              className="w-full"
              data-testid="settings-sound-toggle"
              onClick={() => {
                const next = !muted;
                setMutedState(next);
                setMuted(next);
              }}
            >
              {muted ? '🔇 효과음 꺼짐' : '🔊 효과음 켜짐'}
            </Button>
          </div>
        </div>
      </Card>

      <Link href="/parents" className="card focus-ring mt-3 flex items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="block font-extrabold">보호자 화면</span>
          <span className="block text-sm text-muted">학습 리포트와 기록 관리</span>
        </span>
        <span aria-hidden className="text-muted">
          ▶
        </span>
      </Link>
    </main>
  );
}
