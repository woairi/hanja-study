'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ClientOnly from '@/components/ClientOnly';
import Modal from '@/components/Modal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ALL_KANJI } from '@/lib/kanji';
import { getWeakTop, reviewTarget } from '@/lib/learningSummary';
import { clearAllLocalState, loadState, saveState } from '@/lib/storage';

const LINKS = [
  { href: '/progress/report', title: '주간 리포트', detail: '이번 주 학습을 그림으로 저장하거나 공유합니다.' },
  { href: '/progress/export', title: '내보내기', detail: '약한 한자와 복습할 한자 목록을 복사하거나 파일로 저장합니다.' },
  { href: '/about', title: '앱 안내', detail: '급수 기준과 기록이 저장되는 방식을 설명합니다.' },
];

export default function ParentsPage() {
  return (
    <ClientOnly>
      <Parents />
    </ClientOnly>
  );
}

function Parents() {
  const router = useRouter();
  const [st] = useState(loadState);
  const [now] = useState(() => Date.now());
  const [showReset, setShowReset] = useState(false);

  const weak = getWeakTop(st.progress, 50)
    .filter((w) => w.wrong > 0)
    .slice(0, 10)
    .flatMap((w) => {
      const k = ALL_KANJI.find((x) => x.id === w.id);
      return k ? [{ ...w, k }] : [];
    });

  function redoOnboarding() {
    saveState({ ...st, settings: { ...st.settings, onboardingCompleted: false, onboardingCompletedAt: undefined, onboardingSkipped: undefined } });
    router.push('/onboarding');
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <Link className="tap text-link underline" href="/settings">
        ← 설정
      </Link>
      <h1 className="text-2xl font-extrabold tracking-tight">보호자 화면</h1>

      <Card className="mt-3 p-4">
        <h2 className="text-lg font-extrabold">학습 기록</h2>
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1">
          <dt className="text-muted">배운 한자</dt>
          <dd className="text-right font-bold">{Object.keys(st.progress).length}자</dd>
          <dt className="text-muted">복습할 한자</dt>
          <dd className="text-right font-bold">{reviewTarget(st.progress, now).total}자</dd>
          <dt className="text-muted">지금까지 푼 문제</dt>
          <dd className="text-right font-bold">{st.stats.quizAnswered}개</dd>
          <dt className="text-muted">마지막 학습일</dt>
          <dd className="text-right font-bold">{st.streak.lastStudyDate || '없음'}</dd>
        </dl>
      </Card>

      <Card className="mt-3 p-4">
        <h2 className="text-lg font-extrabold">자주 틀리는 한자 10개</h2>
        {weak.length === 0 ? (
          <p className="mt-1 text-sm text-muted">아직 틀린 기록이 없습니다.</p>
        ) : (
          <table className="mt-2 w-full text-left">
            <thead className="text-sm text-muted">
              <tr>
                <th className="font-normal">한자</th>
                <th className="font-normal">급수</th>
                <th className="text-right font-normal">틀림</th>
                <th className="text-right font-normal">맞힘</th>
              </tr>
            </thead>
            <tbody>
              {weak.map(({ k, wrong, correct }) => (
                <tr key={k.id}>
                  <td>
                    <span className="text-xl font-bold">{k.hanja}</span> {k.meaning} {k.reading}
                  </td>
                  <td className="text-sm text-muted">{k.gradeLabel}</td>
                  <td className="text-right">{wrong}</td>
                  <td className="text-right">{correct}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="mt-3 divide-y divide-line px-4">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="focus-ring flex items-center justify-between gap-3 py-3">
            <span>
              <span className="block font-extrabold">{l.title}</span>
              <span className="block text-sm text-muted">{l.detail}</span>
            </span>
            <span aria-hidden className="text-muted">
              ▶
            </span>
          </Link>
        ))}
      </Card>

      <Card className="mt-3 p-4">
        <h2 className="text-lg font-extrabold">다시 시작</h2>
        <p className="mt-1 text-sm text-muted">학습 기록은 이 기기에만 저장되어, 초기화하면 되돌릴 수 없습니다.</p>
        <div className="mt-3 grid gap-2">
          <Button variant="ghost" onClick={redoOnboarding}>
            처음 설정 다시 하기
          </Button>
          <Button variant="ghost" onClick={() => setShowReset(true)} data-testid="settings-reset-open">
            학습 기록 전체 초기화
          </Button>
        </div>
      </Card>

      {showReset && (
        <ResetModal
          onClose={() => setShowReset(false)}
          onReset={() => {
            clearAllLocalState();
            router.push('/');
          }}
        />
      )}
    </main>
  );
}

function ResetModal({ onClose, onReset }: { onClose: () => void; onReset: () => void }) {
  const [ack, setAck] = useState(false);
  const [text, setText] = useState('');

  return (
    <Modal open title="학습 기록을 모두 지울까요?" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p>학습 진행, 복습 일정, 연속 학습일, 퀴즈 통계, 뱃지, 이어하기, 설정이 모두 삭제됩니다.</p>
        <label className="flex min-h-11 items-center gap-2 rounded-2xl border-2 border-line p-3">
          <input
            type="checkbox"
            className="h-5 w-5"
            checked={ack}
            onChange={(e) => setAck(e.target.checked)}
            data-testid="settings-reset-ack"
          />
          되돌릴 수 없다는 것을 확인했습니다.
        </label>
        <label className="block">
          <span className="text-muted">
            확인을 위해 <b>RESET</b>을 입력해 주세요.
          </span>
          <input
            className="focus-ring mt-2 w-full rounded-2xl border-2 border-line bg-panel-strong px-3 py-3 text-base font-extrabold"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="RESET"
            autoCapitalize="characters"
            spellCheck={false}
            data-testid="settings-reset-input"
          />
        </label>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          취소
        </Button>
        <Button disabled={!ack || text.trim().toUpperCase() !== 'RESET'} data-testid="settings-reset-confirm" onClick={onReset}>
          모두 지우기
        </Button>
      </div>
    </Modal>
  );
}
