'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { StateCard } from '@/components/ui/StateCard';
import { InstantFeedback } from '@/components/quiz/InstantFeedback';
import { ALL_KANJI, kanjiByGradeLabel } from '@/lib/kanji';
import type { GradeLabel, KanjiItem } from '@/lib/types';
import { addXp, bumpDailyQuizStats, loadState, saveState } from '@/lib/storage';
import { applyAnswer } from '@/lib/srs';
import { makeQuiz, type QuizQuestion } from '@/lib/quiz';
import { makeRetryQuestion } from '@/lib/retry';
import {
  loadLastSession,
  saveLastSession,
  clearLastSession,
  type PendingRetry,
  type QuizAnswer,
} from '@/lib/session';
import { logEvent } from '@/lib/telemetry';
import { calcQuizXp, classifyWrongReason, saveQuizResult } from '@/lib/quizResult';
import { feedbackCorrect, feedbackWrong } from '@/lib/feedback';

type StudySession = {
  gradeLabel: GradeLabel;
  n: 5 | 10 | 15;
  itemIds: string[];
  startedAt: number;
};

const LEGACY_SESSION_KEY = 'hanja-study:session';
const RETRY_KEY = 'hanja-study:retry';

function sessionKey(quizId: string) {
  return `hanja-study:session:${quizId}`;
}

export default function QuizClient() {
  const sp = useSearchParams();
  const params = useParams<{ id: string }>();
  const quizId = params?.id || 'session';
  const grade = (sp.get('grade') || '8급') as GradeLabel;

  const router = useRouter();
  const [didFinishRedirect, setDidFinishRedirect] = useState(false);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [sessionMissing, setSessionMissing] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  // 답을 확인한 직후 잠깐 true. 정답은 자동으로 넘어가고, 오답은 해설을 읽고 "다음"을 눌러야 넘어간다.
  const [advancing, setAdvancing] = useState(false);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [hintEliminated, setHintEliminated] = useState<string[]>([]);
  const [sparkleKey, setSparkleKey] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  // answers[i]는 questions[i]의 답이다. 답은 한 번만 할 수 있다.
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [pendingRetry, setPendingRetry] = useState<PendingRetry[]>([]);
  // 이어하기로 저장할 세션 정보 (오답 다시풀기는 저장하지 않으므로 null)
  const [resumable, setResumable] = useState<StudySession | null>(null);

  useEffect(() => {
    setSessionChecked(false);
    setSessionMissing(false);

    const retry = sp.get('retry') === '1';
    if (retry) {
      try {
        const rawRetry = window.sessionStorage.getItem(RETRY_KEY);
        if (!rawRetry) {
          setSessionMissing(true);
          setSessionChecked(true);
          return;
        }

        const retryIds = JSON.parse(rawRetry) as string[];
        const items: KanjiItem[] = retryIds
          .map((id) => ALL_KANJI.find((k) => k.id === id))
          .filter((x): x is KanjiItem => !!x);

        if (!items.length) {
          setSessionMissing(true);
          setSessionChecked(true);
          return;
        }

        const pool = kanjiByGradeLabel(grade);
        setQuestions(makeQuiz(items, pool));
        setQIdx(0);
        setChosen(null);
        setAdvancing(false);
        setHintUsed(false);
        setHintEliminated([]);
        setAnswers([]);
        setPendingRetry([]);
        setResumable(null);
        setSessionChecked(true);
        return;
      } catch {
        setSessionMissing(true);
        setSessionChecked(true);
        return;
      }
    }

    try {
      const last = loadLastSession();
      const resumed = sp.get('resume') === '1' && last?.mode === 'quiz' ? last : null;

      let session: StudySession;
      if (resumed) {
        // localStorage 기준으로 복원하므로 새 탭에서도 이어할 수 있다
        session = { gradeLabel: resumed.gradeLabel, n: resumed.n, itemIds: resumed.itemIds, startedAt: resumed.startedAt };
      } else {
        const raw = window.sessionStorage.getItem(sessionKey(quizId)) || window.sessionStorage.getItem(LEGACY_SESSION_KEY);
        if (!raw) {
          setSessionMissing(true);
          setSessionChecked(true);
          return;
        }
        session = { ...(JSON.parse(raw) as StudySession), startedAt: Date.now() };
      }

      const items: KanjiItem[] = session.itemIds
        .map((id) => ALL_KANJI.find((k) => k.id === id))
        .filter((x): x is KanjiItem => !!x);

      if (!items.length) {
        setSessionMissing(true);
        setSessionChecked(true);
        return;
      }

      const saved = resumed?.quiz;
      setQuestions(saved?.questions ?? makeQuiz(items, kanjiByGradeLabel(session.gradeLabel)));
      setAnswers(saved?.answers ?? []);
      setPendingRetry(saved?.pendingRetry ?? []);
      setQIdx(saved?.answers.length ?? 0);
      setChosen(null);
      setAdvancing(false);
      setHintUsed(false);
      setHintEliminated([]);
      setResumable(session);
      setSessionChecked(true);
    } catch {
      setSessionMissing(true);
      setSessionChecked(true);
    }
  }, [grade, sp, quizId]);

  // 문제/답이 바뀔 때마다 저장해서, 언제 나가도 그 자리에서 이어할 수 있게 한다.
  useEffect(() => {
    if (!resumable || !questions.length) return;
    saveLastSession({
      version: 1,
      mode: 'quiz',
      gradeLabel: resumable.gradeLabel,
      n: resumable.n,
      itemIds: resumable.itemIds,
      qIdx: answers.length,
      quiz: { questions, answers, pendingRetry },
      startedAt: resumable.startedAt,
      updatedAt: Date.now(),
    });
  }, [resumable, questions, answers, pendingRetry]);

  // If any scheduled retry is due at current index, insert it *before* rendering this index.
  useEffect(() => {
    const due = pendingRetry.filter((r) => r.dueAt === qIdx);
    if (!due.length) return;

    setQuestions((prevQs) => {
      const pool = kanjiByGradeLabel(grade);
      const map = new Map(ALL_KANJI.map((k) => [k.id, k] as const));
      const inserts = due
        .map((r) => map.get(r.kanjiId))
        .filter((x): x is KanjiItem => !!x)
        .map((k) => {
          const qq = makeRetryQuestion(k, pool);
          return { ...qq, id: `retry-${k.id}-${Date.now()}`, kanjiId: k.id };
        });

      if (!inserts.length) return prevQs;
      const next = [...prevQs];
      next.splice(qIdx, 0, ...inserts);
      return next;
    });

    setPendingRetry((p) => p.filter((r) => r.dueAt !== qIdx));
  }, [qIdx, pendingRetry, grade]);

  const q = questions[qIdx];
  const past = answers[qIdx]; // 이미 답한 문제면 그 답 (다시 풀 수 없고 보기만 한다)
  const picked = past?.chosenId ?? chosen;
  // 마지막 문제 뒤에 재출제할 오답이 남아 있으면 아직 끝이 아니다
  const done = questions.length > 0 && qIdx >= questions.length && !pendingRetry.some((r) => r.dueAt === qIdx);
  // 오답 해설이 하단 버튼에 가려지는 작은 화면에서는 보이는 만큼만 스크롤한다 (여백은 scroll-mb)
  useEffect(() => {
    if (past && !past.correct) feedbackRef.current?.scrollIntoView({ block: 'nearest' });
  }, [past]);
  const hintCandidates = useMemo(() => {
    if (!q) return [] as string[];
    return q.options
      .map((o) => o.value)
      .filter((v) => v !== q.answer)
      .filter((v) => v !== chosen);
  }, [q, chosen]);
  const canUseHint = !past && !hintUsed && hintCandidates.length > 0;
  useEffect(() => {
    // Per-question UI state should reset on navigation.
    setHintUsed(false);
    setHintEliminated([]);
  }, [qIdx]);

  const score = useMemo(() => answers.filter((a) => a.correct).length, [answers]);
  const quickStudyHref = useMemo(() => {
    const n = loadState().settings.dailyCount || 5;
    return `/study?grade=${encodeURIComponent(grade)}&n=${n}`;
  }, [grade]);
  const wrongKanjiIds = useMemo(() => {
    const set = new Set<string>();
    for (const a of answers) {
      if (!a.correct) set.add(a.kanjiId);
    }
    return [...set];
  }, [answers]);



  useEffect(() => {
    if (!done || didFinishRedirect) return;

    // finished → clear resume marker + go to summary screen
    clearLastSession();

    const total = questions.length;
    const xp = calcQuizXp(score, total);

    // 오답 이유 분류
    const wrongDetails = answers
      .filter((a) => !a.correct)
      .map((a) => {
        const correctKanji = ALL_KANJI.find((k) => k.id === a.kanjiId);
        const chosenKanji = a.chosenId ? ALL_KANJI.find((k) => k.id === a.chosenId || k.hanja === a.chosenId || k.meaning === a.chosenId || k.reading === a.chosenId) : undefined;
        return {
          kanjiId: a.kanjiId,
          chosenId: a.chosenId,
          reason: correctKanji ? classifyWrongReason(correctKanji, chosenKanji) : ('unknown' as const),
        };
      });

    saveQuizResult({
      version: 1,
      quizId,
      grade,
      total,
      score,
      wrongKanjiIds,
      wrongDetails,
      xp,
      finishedAt: Date.now(),
    });

    saveState(addXp(loadState(), xp));
    logEvent('quiz_done', { grade, score, total });
    setDidFinishRedirect(true);
    router.replace(`/quiz/result?grade=${encodeURIComponent(grade)}&quizId=${encodeURIComponent(quizId)}`);
  }, [done, didFinishRedirect, grade, quizId, questions.length, router, score, wrongKanjiIds]);

  function commitResult(isCorrect: boolean, kanjiId: string) {
    const now = Date.now();
    let st = loadState();
    const prev = st.progress[kanjiId];
    if (!prev) return;
    const k = ALL_KANJI.find((x) => x.id === kanjiId);
    st.progress[kanjiId] = applyAnswer(prev, isCorrect, now, { gradeLabel: k?.gradeLabel });
    st.stats.quizAnswered = (st.stats.quizAnswered || 0) + 1;
    st = bumpDailyQuizStats(st, { at: now, correct: isCorrect });
    saveState(st);
  }

  if (!sessionChecked && !questions.length) {
    return (
      <main className="mx-auto min-h-[100svh] max-w-md p-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
        <Card className="p-4">
          <div className="animate-pulse">
            <div className="h-6 w-24 rounded-full bg-track" />
            <div className="mt-3 h-7 w-3/4 rounded bg-track" />
            <div className="mt-4 space-y-2">
              <div className="h-14 rounded-2xl bg-track" />
              <div className="h-14 rounded-2xl bg-track" />
              <div className="h-14 rounded-2xl bg-track" />
              <div className="h-14 rounded-2xl bg-track" />
            </div>
            <div className="mt-3 h-16 rounded-2xl bg-track" />
          </div>
        </Card>
      </main>
    );
  }

  if (sessionChecked && (sessionMissing || !questions.length)) {
    return (
      <main className="mx-auto min-h-[100svh] max-w-md p-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
        <StateCard
          icon="🧭"
          title="퀴즈 세션을 찾을 수 없어"
          description="먼저 학습을 시작한 다음 퀴즈로 넘어가면 이어서 풀 수 있어."
          hint="세션이 만료됐거나 직접 진입한 경우일 수 있어."
          actions={[
            { label: '오늘 학습 시작', href: quickStudyHref, variant: 'primary', testId: 'quiz-missing-start-study' },
            { label: '홈으로', href: '/', variant: 'ghost', testId: 'quiz-missing-home' },
          ]}
        />
      </main>
    );
  }

  if (done || !q) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center p-4 text-center">
        <Card className="w-full p-6">
          <div className="text-4xl">🏁</div>
          <h1 className="mt-2 text-2xl font-extrabold">결과 정리중…</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
            잠깐만! 결과 화면으로 이동할게.
          </p>
          <Link className="btn btn-ghost focus-ring mt-4 inline-flex w-full items-center justify-center" href="/">
            홈으로
          </Link>
        </Card>
      </main>
    );
  }


  return (
    <main className="mx-auto min-h-[100svh] max-w-md p-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
      <div className="mb-3 flex items-center justify-between">
        <Link className="tap text-link underline" href="/">
          ← 홈
        </Link>
        <div className="text-sm" style={{ color: 'var(--muted)' }} data-testid="quiz-counter">
          {qIdx + 1}/{questions.length}
        </div>
      </div>

      <div className="mb-3">
        <div className="h-2 w-full rounded-full bg-track">
          <div
            className="h-2 rounded-full"
            style={{
              width: `${Math.round(((qIdx + 1) / questions.length) * 100)}%`,
              background: 'linear-gradient(180deg, var(--primary), var(--primary-600))',
            }}
          />
        </div>
      </div>

      <Card className={`p-4 ${past?.correct ? 'pop' : ''}`}>
        <div className="text-sm">
          <span
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold"
            style={{ background: 'var(--tint)', color: 'var(--text)' }}
          >
            {q.kind === 'trap' ? '🪤 함정' : q.kind === 'meaning' ? '💡 뜻' : '🔊 음'}
          </span>
        </div>
        <div className="mt-3 min-h-[3.25rem] text-xl font-extrabold leading-snug break-words" data-testid="quiz-prompt">{q.prompt}</div>

        <div className="mt-4 grid grid-cols-1 gap-2">
          {q.options.map((o, oi) => {
            const selected = picked === o.value;
            const eliminated = !past && hintEliminated.includes(o.value);
            const isCorrectOption = past && o.value === q.answer;
            const isWrongPicked = past && selected && o.value !== q.answer;
            return (
              <button
                key={o.value}
                disabled={!!past || eliminated}
                aria-pressed={selected}
                data-testid={`quiz-option-${oi + 1}`}
                className={`focus-ring rounded-2xl border-2 px-4 py-4 text-left text-lg font-extrabold transition-colors ${
                  eliminated ? 'opacity-30 line-through' : 'disabled:opacity-100'
                } ${
                  isCorrectOption
                    ? 'border-good-line bg-good'
                    : isWrongPicked
                      ? 'border-bad-line bg-bad'
                      : selected
                        ? 'border-pick-line bg-pick pop'
                        : 'border-line'
                }`}
                onClick={() => {
                  if (eliminated) return;
                  setChosen(o.value);
                }}
              >
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 whitespace-normal break-words">{o.text}</span>
                  {selected && !past && (
                    <span className="shrink-0 rounded-full border-2 border-pick-line px-2 py-0.5 text-xs text-pick-text">선택</span>
                  )}
                  {isCorrectOption && <span aria-hidden className="text-xl">✅</span>}
                  {isWrongPicked && <span aria-hidden className="text-xl">❌</span>}
                </div>
              </button>
            );
          })}
        </div>

        <div ref={feedbackRef} className="mt-3 min-h-[6.5rem] scroll-mb-[calc(7.5rem+env(safe-area-inset-bottom))]" data-testid="quiz-feedback">
          {past ? (
            <InstantFeedback
              tone={past.correct ? 'correct' : 'wrong'}
              title={past.correct ? '정답!' : `아깝다! 정답은 ${q.answer}`}
              meta={(() => {
                const parts = [past.hintUsed ? '힌트' : null, past.streak >= 2 ? `연속 ${past.streak}` : null].filter(
                  Boolean
                ) as string[];
                return parts.length ? parts.join(' · ') : undefined;
              })()}
              celebrate={past.correct && advancing}
              confettiKey={confettiKey}
              sparkleKey={sparkleKey}
            >
              {(() => {
                const k = ALL_KANJI.find((x) => x.id === q.kanjiId);
                if (!k) return null;
                const conf = (k.confusables || []).slice(0, 4).join(' ');

                if (past.correct) {
                  return (
                    <div className="text-xs">
                      <div>
                        <span className="font-extrabold">{k.hanja}</span> = {k.meaning} {k.reading}
                      </div>
                      {k.exampleWord ? (
                        <div className="mt-1">
                          예: <span className="font-extrabold">{k.exampleWord}</span>
                        </div>
                      ) : null}
                      {q.kind === 'trap' && conf ? (
                        <div className="mt-1">
                          헷갈리기: <span className="font-extrabold">{conf}</span>
                        </div>
                      ) : null}
                    </div>
                  );
                }

                return (
                  <div>
                    <div>
                      <span className="font-extrabold">{k.hanja}</span> = {k.meaning} {k.reading}
                    </div>
                    {k.exampleWord ? (
                      <div className="mt-1">
                        예: <span className="font-extrabold">{k.exampleWord}</span>
                        {k.exampleMeaning ? ` · ${k.exampleMeaning}` : ''}
                      </div>
                    ) : null}
                    {q.kind === 'trap' && conf ? (
                      <div className="mt-1">
                        헷갈리기: <span className="font-extrabold">{conf}</span>
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </InstantFeedback>
          ) : (
            <div aria-hidden />
          )}
        </div>
      </Card>

      <div className="mt-3 text-xs" style={{ color: 'var(--muted)' }}>
        정답/오답은 자동으로 복습 일정에 반영돼. 힌트는 문제당 1회 사용 가능해.
      </div>

      {/* bottom bar */}
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Card className="flex gap-2 p-3" data-testid="quiz-actions">
          <button
            className="btn btn-ghost focus-ring flex-1"
            data-testid="quiz-prev"
            onClick={() => {
              if (advancing) return;
              setChosen(null);
              setQIdx((i) => Math.max(0, i - 1));
            }}
            disabled={qIdx === 0 || advancing}
          >
            이전
          </button>

          <button
            className="btn btn-ghost focus-ring flex-1"
            data-testid="quiz-hint"
            disabled={!canUseHint}
            onClick={() => {
              if (!q || !canUseHint) return;

              // Keep at least 2 choices available.
              const need = Math.max(1, q.options.length - 2);
              const picked: string[] = [];
              for (const v of [...hintCandidates].sort(() => Math.random() - 0.5)) {
                if (picked.length >= need) break;
                picked.push(v);
              }

              if (!picked.length) return;
              setHintUsed(true);
              setHintEliminated(picked);
              logEvent('quiz_hint_use', { grade, kind: q.kind });
            }}
          >
            {hintUsed ? '힌트 사용완료' : hintCandidates.length === 0 ? '힌트 없음' : '힌트'}
          </button>

          <button
            className="btn btn-primary focus-ring flex-1 disabled:opacity-50"
            data-testid="quiz-confirm"
            disabled={advancing || (!past && !chosen)}
            onClick={() => {
              if (past) {
                setQIdx((i) => i + 1);
                return;
              }
              if (!q || !chosen) return;
              const isCorrect = chosen === q.answer;
              const streak = isCorrect ? (answers[answers.length - 1]?.streak ?? 0) + 1 : 0;

              setAdvancing(true);

              if (isCorrect) {
                setConfettiKey((k) => k + 1);
                setSparkleKey((k) => k + 1);
                feedbackCorrect();
              } else {
                // schedule one re-try after 3 more questions
                setPendingRetry((p) => [...p, { kanjiId: q.kanjiId, dueAt: qIdx + 4 }]);
                feedbackWrong();
              }

              setAnswers((a) => [...a, { qid: q.id, correct: isCorrect, hintUsed, kanjiId: q.kanjiId, chosenId: chosen, streak }]);
              commitResult(isCorrect, q.kanjiId);

              window.setTimeout(() => {
                setAdvancing(false);
                setChosen(null);
                if (isCorrect) setQIdx((i) => i + 1);
              }, 650);
            }}
          >
            {past && !advancing ? '다음' : '확인'}
          </button>
        </Card>
      </div>
    </main>
  );
}
