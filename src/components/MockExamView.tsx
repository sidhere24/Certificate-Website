import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Flag,
  Printer,
  ShieldCheck,
  Strikethrough,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  buildBlueprintMockQuestions,
  computeDomainPacing,
  computeReadinessVerdict,
  isQuestionCorrect,
} from '../engine/readiness';
import { MistakeCoachPanel } from './MistakeCoachPanel';
import type {
  CaseStudyBundle,
  ExamTrack,
  MockAttempt,
  Question,
} from '../types';

interface MockExamViewProps {
  track: ExamTrack;
  learnerName: string;
  seenQuestionIds?: string[];
  missedQuestionIds?: string[];
  weakDomainIds?: string[];
  initialInspectAttempt?: MockAttempt | null;
  onCompleteMock: (attempt: MockAttempt, missedQuestions: Question[]) => void;
  onDrillDomain: (domainId: string) => void;
  onBackToDashboard: () => void;
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockExamView({
  track,
  learnerName,
  seenQuestionIds = [],
  missedQuestionIds = [],
  weakDomainIds = [],
  initialInspectAttempt,
  onCompleteMock,
  onDrillDomain,
  onBackToDashboard,
}: MockExamViewProps) {
  const [phase, setPhase] = useState<
    'briefing' | 'running' | 'report' | 'casestudy'
  >(initialInspectAttempt ? 'report' : 'briefing');
  const [mode, setMode] = useState<'sprint' | 'half' | 'full'>('sprint');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [timeSpentByQuestion, setTimeSpentByQuestion] = useState<
    Record<string, number>
  >({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [struckOptions, setStruckOptions] = useState<Record<string, number[]>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalDurationSeconds, setTotalDurationSeconds] = useState(0);
  const [startedAtIso, setStartedAtIso] = useState('');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [activeAttempt, setActiveAttempt] = useState<MockAttempt | null>(
    initialInspectAttempt ?? null
  );
  const [showCertificate, setShowCertificate] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'missed'>('all');

  // Split-screen case study state
  const [activeCaseStudy, setActiveCaseStudy] = useState<CaseStudyBundle | null>(
    null
  );
  const [caseAnswers, setCaseAnswers] = useState<Record<string, number[]>>({});
  const [caseGraded, setCaseGraded] = useState(false);

  useEffect(() => {
    if (initialInspectAttempt) {
      setActiveAttempt(initialInspectAttempt);
      setPhase('report');
    } else {
      setPhase('briefing');
      setActiveAttempt(null);
    }
  }, [initialInspectAttempt, track.id]);

  const sprintCount = Math.min(track.questions.length, 10);
  const halfCount = Math.min(
    track.questions.length,
    Math.max(15, Math.round(track.officialQuestionCount / 2))
  );
  const fullCount = Math.min(track.questions.length, track.officialQuestionCount);
  const showHalfOption = track.questions.length > 15 && halfCount < fullCount;

  const unseenCount = useMemo(() => {
    const seen = new Set(seenQuestionIds);
    return track.questions.filter((q) => !seen.has(q.id)).length;
  }, [track.questions, seenQuestionIds]);

  const computeDurationSeconds = (
    selectedMode: 'sprint' | 'half' | 'full',
    count: number
  ) => {
    if (selectedMode === 'full' && count >= track.officialQuestionCount) {
      return track.officialDurationMinutes * 60;
    }
    const secPerItem = Math.max(
      60,
      Math.round(
        (track.officialDurationMinutes * 60) /
          Math.max(1, track.officialQuestionCount)
      )
    );
    return Math.max(300, count * secPerItem);
  };

  const startMockSession = (selectedMode: 'sprint' | 'half' | 'full') => {
    const qCount =
      selectedMode === 'sprint'
        ? sprintCount
        : selectedMode === 'half'
        ? halfCount
        : fullCount;
    const drawn = buildBlueprintMockQuestions(track, qCount, Date.now() % 10000, {
      seenQuestionIds,
      missedQuestionIds,
      weakDomainIds,
    });
    const durationSec = computeDurationSeconds(selectedMode, drawn.length);
    setMode(selectedMode);
    setQuestions(drawn);
    setCurrentIndex(0);
    setAnswers({});
    setTimeSpentByQuestion({});
    setFlaggedIds([]);
    setStruckOptions({});
    setTotalDurationSeconds(durationSec);
    setSecondsLeft(durationSec);
    setStartedAtIso(new Date().toISOString());
    setShowSubmitConfirm(false);
    setShowCertificate(false);
    setPhase('running');
  };

  const openCaseStudy = (cs: CaseStudyBundle) => {
    setActiveCaseStudy(cs);
    setCaseAnswers({});
    setCaseGraded(false);
    setPhase('casestudy');
  };

  const finalizeMock = useCallback(() => {
    const completedAt = new Date().toISOString();
    const verdict = computeReadinessVerdict(track, questions, answers, completedAt);
    const elapsedSeconds = Math.max(1, totalDurationSeconds - secondsLeft);
    const attempt: MockAttempt = {
      id: `mock-${track.id}-${Date.now()}`,
      examId: track.id,
      mode,
      startedAt: startedAtIso || completedAt,
      completedAt,
      elapsedSeconds,
      questionIds: questions.map((q) => q.id),
      answers,
      flaggedIds,
      timeSpentByQuestion,
      verdict,
    };

    const missed = questions.filter((q) => !isQuestionCorrect(q, answers[q.id]));
    setActiveAttempt(attempt);
    setShowSubmitConfirm(false);
    setPhase('report');
    onCompleteMock(attempt, missed);
  }, [
    answers,
    flaggedIds,
    mode,
    onCompleteMock,
    questions,
    secondsLeft,
    startedAtIso,
    timeSpentByQuestion,
    totalDurationSeconds,
    track,
  ]);

  const currentQuestion = questions[currentIndex];

  // Live countdown timer + per-question elapsed time accumulator
  useEffect(() => {
    if (phase !== 'running') return;
    if (secondsLeft <= 0) {
      finalizeMock();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
      if (currentQuestion) {
        setTimeSpentByQuestion((prev) => ({
          ...prev,
          [currentQuestion.id]: (prev[currentQuestion.id] ?? 0) + 1,
        }));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, secondsLeft, finalizeMock, currentQuestion]);

  const toggleAnswer = (question: Question, optIdx: number) => {
    setAnswers((prev) => {
      const existing = prev[question.id] ?? [];
      if (question.multiSelect) {
        if (existing.includes(optIdx)) {
          return { ...prev, [question.id]: existing.filter((i) => i !== optIdx) };
        }
        return { ...prev, [question.id]: [...existing, optIdx] };
      }
      return { ...prev, [question.id]: [optIdx] };
    });
  };

  const toggleStrike = (questionId: string, optIdx: number) => {
    setStruckOptions((prev) => {
      const existing = prev[questionId] ?? [];
      if (existing.includes(optIdx)) {
        return { ...prev, [questionId]: existing.filter((i) => i !== optIdx) };
      }
      return { ...prev, [questionId]: [...existing, optIdx] };
    });
  };

  const toggleFlag = (questionId: string) => {
    setFlaggedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  // Keyboard shortcuts during running mock
  useEffect(() => {
    if (phase !== 'running' || !currentQuestion || showSubmitConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        toggleFlag(currentQuestion.id);
      } else if (e.key === 'ArrowRight' || e.key === 'n') {
        setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'p') {
        setCurrentIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, currentQuestion, questions.length, showSubmitConfirm]);

  const answeredCount = useMemo(
    () => questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length,
    [questions, answers]
  );

  // BRIEFING SCREEN
  if (phase === 'briefing') {
    const sprintMin = Math.round(computeDurationSeconds('sprint', sprintCount) / 60);
    const halfMin = Math.round(computeDurationSeconds('half', halfCount) / 60);
    const fullMin = Math.round(computeDurationSeconds('full', fullCount) / 60);

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {track.vendor} · {track.code} · {track.questions.length.toLocaleString()} verified scenarios · {unseenCount.toLocaleString()} unseen
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Timed Blueprint Readiness Mock
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Earn an honest, domain-weighted readiness verdict before spending ${track.retakeFeeUsd} on an official exam slot. Adaptive draw automatically prioritizes unseen scenarios and your active weak domains while tracking per-domain time sinks.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-slate-100 dark:border-slate-800 text-sm">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Pass Mark Rule</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {track.passMark.label}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Official Exam Shape</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {track.officialQuestionCount} Q · {track.officialDurationMinutes} min
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Adaptive Draw</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {unseenCount.toLocaleString()} unseen prioritized
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Honest Pass-Mark Policy &amp; Pacing Telemetry
            </p>
            <p>{track.passMark.explanation}</p>
            <p>
              Exam tools enabled: live countdown clock (auto-submits at 00:00), per-question time-sink tracking, distractor strike-out, question flagging (<span className="font-mono">F</span>), and keyboard navigation (<span className="font-mono">← / →</span>).
            </p>
          </div>

          <div
            className={`grid grid-cols-1 ${
              showHalfOption ? 'md:grid-cols-3' : 'sm:grid-cols-2'
            } gap-4 pt-2`}
          >
            <button
              type="button"
              onClick={() => startMockSession('sprint')}
              className="text-left rounded-xl border border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 p-4 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors space-y-1"
            >
              <div className="text-sm font-bold text-blue-800 dark:text-blue-300">
                Blueprint Sprint ({sprintCount} Qs)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                {sprintMin} min clock · Adaptive unseen diagnostic
              </p>
            </button>

            {showHalfOption && (
              <button
                type="button"
                onClick={() => startMockSession('half')}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 hover:border-blue-500 dark:hover:border-blue-500 transition-colors space-y-1"
              >
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Half-Contract Mock ({halfCount} Qs)
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  {halfMin} min clock · Balanced endurance run
                </p>
              </button>
            )}

            <button
              type="button"
              onClick={() => startMockSession('full')}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 hover:border-slate-400 dark:hover:border-slate-500 transition-colors space-y-1"
            >
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Official Contract Mock ({fullCount} Qs)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                {fullMin} min clock · Exam-day simulation
              </p>
            </button>
          </div>

          {/* Split-Screen Case Studies Section (when authored for track) */}
          {track.caseStudies && track.caseStudies.length > 0 && (
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Briefcase className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>Split-Screen Architecture Case Study Simulator</span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {track.caseStudies.map((cs) => (
                  <div
                    key={cs.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {cs.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {cs.organization} · {cs.questions.length} linked architectural questions
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCaseStudy(cs)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Launch Case Study →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            >
              ← Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // SPLIT-SCREEN CASE STUDY SIMULATOR
  if (phase === 'casestudy' && activeCaseStudy) {
    const csCorrect = activeCaseStudy.questions.filter((q) =>
      isQuestionCorrect(q, caseAnswers[q.id])
    ).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {track.code} · Split-Screen Case Study
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
              {activeCaseStudy.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setPhase('briefing')}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            ← Back to Mock Briefing
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Sticky Architecture Dossier */}
          <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="space-y-1.5">
              <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
                {activeCaseStudy.organization}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeCaseStudy.background}
              </p>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                Technical Requirements
              </h2>
              <ul className="space-y-1.5 list-disc pl-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeCaseStudy.requirements.map((req, i) => (
                  <li key={i}>{req}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-400">
                Hard Constraints
              </h2>
              <ul className="space-y-1.5 list-disc pl-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeCaseStudy.constraints.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </aside>

          {/* Right Linked Questions Pane */}
          <div className="lg:col-span-7 space-y-5">
            {caseGraded && (
              <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/20 p-4 flex items-center justify-between gap-3">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Case Study Score:{' '}
                  <span className="font-mono tabular-nums">
                    {csCorrect}/{activeCaseStudy.questions.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCaseAnswers({});
                    setCaseGraded(false);
                  }}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                >
                  Retry Case Study
                </button>
              </div>
            )}

            {activeCaseStudy.questions.map((q, qIdx) => {
              const picked = caseAnswers[q.id] ?? [];
              return (
                <article
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                >
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Case Question {qIdx + 1} of {activeCaseStudy.questions.length}
                    {q.multiSelect
                      ? ` · Select ${q.correctIndices.length} (strict)`
                      : ' · Single select'}
                  </div>
                  <p className="text-sm sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                    {q.prompt}
                  </p>

                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const isSel = picked.includes(oIdx);
                      const isRight = q.correctIndices.includes(oIdx);
                      let cls =
                        'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';
                      if (caseGraded) {
                        if (isRight) {
                          cls =
                            'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/25';
                        } else if (isSel) {
                          cls =
                            'border-rose-300 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/25';
                        }
                      } else if (isSel) {
                        cls =
                          'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 dark:border-blue-500';
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={caseGraded}
                          onClick={() => {
                            setCaseAnswers((prev) => {
                              const cur = prev[q.id] ?? [];
                              if (q.multiSelect) {
                                return {
                                  ...prev,
                                  [q.id]: cur.includes(oIdx)
                                    ? cur.filter((x) => x !== oIdx)
                                    : [...cur, oIdx],
                                };
                              }
                              return { ...prev, [q.id]: [oIdx] };
                            });
                          }}
                          className={`w-full text-left rounded-lg border px-4 py-3 text-sm space-y-1 transition-colors ${cls}`}
                        >
                          <div className="text-slate-900 dark:text-slate-100">
                            {String.fromCharCode(65 + oIdx)}. {opt}
                          </div>
                          {caseGraded && (
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              {q.optionReasons[oIdx]}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {caseGraded && !isQuestionCorrect(q, picked) && (
                    <MistakeCoachPanel
                      examCode={track.code}
                      domainName={activeCaseStudy.title}
                      question={q}
                      userIndices={picked}
                    />
                  )}
                </article>
              );
            })}

            {!caseGraded && (
              <button
                type="button"
                onClick={() => setCaseGraded(true)}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Grade Case Study Answers
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // RUNNING EXAM SIMULATOR
  if (phase === 'running' && currentQuestion) {
    const selected = answers[currentQuestion.id] ?? [];
    const struck = struckOptions[currentQuestion.id] ?? [];
    const isFlagged = flaggedIds.includes(currentQuestion.id);
    const domain = track.domains.find((d) => d.id === currentQuestion.domainId);
    const lowTime = secondsLeft < 120;
    const itemSec = timeSpentByQuestion[currentQuestion.id] ?? 0;

    return (
      <div className="space-y-6">
        {/* Top Exam Status Strip */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {track.code} Timed Mock
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Question {currentIndex + 1} of {questions.length}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              {answeredCount}/{questions.length} answered · {itemSec}s on item
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div
              className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${
                lowTime
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
              aria-label="Time remaining"
            >
              <Clock className="w-4 h-4" />
              <span>{formatClock(secondsLeft)}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitConfirm(true)}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Submit &amp; Grade Mock
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question Stage */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {domain ? `${domain.code}. ${domain.name} (${domain.weightPct}% wt)` : ''}{' '}
                {currentQuestion.multiSelect && (
                  <span className="text-blue-700 dark:text-blue-400 font-semibold">
                    · Select {currentQuestion.correctIndices.length} (No partial credit)
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => toggleFlag(currentQuestion.id)}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors ${
                  isFlagged
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isFlagged ? 'Flagged' : 'Flag for review'}</span>
              </button>
            </div>

            <p className="text-base sm:text-[17px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
              {currentQuestion.prompt}
            </p>

            <div className="space-y-3" role="group" aria-label="Answer options">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selected.includes(idx);
                const isStruck = struck.includes(idx);
                const letter = String.fromCharCode(65 + idx);
                return (
                  <div
                    key={idx}
                    className={`flex items-stretch gap-2 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleAnswer(currentQuestion, idx)}
                      aria-pressed={isSelected}
                      className="flex-1 text-left px-4 py-3.5 flex items-start gap-3"
                    >
                      <span
                        className={`w-6 h-6 rounded-md font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-blue-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {letter}
                      </span>
                      <span
                        className={`text-sm leading-relaxed ${
                          isStruck
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {opt}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleStrike(currentQuestion.id, idx)}
                      title={isStruck ? 'Restore option' : 'Strike out distractor'}
                      aria-label={`${isStruck ? 'Restore' : 'Strike out'} option ${letter}`}
                      className={`px-3 border-l border-slate-100 dark:border-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors ${
                        isStruck ? 'text-rose-600 dark:text-rose-400' : ''
                      }`}
                    >
                      <Strikethrough className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              {currentIndex + 1 < questions.length ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg transition-colors"
                >
                  <span>Next Question</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(true)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  Review &amp; Submit Mock
                </button>
              )}
            </div>
          </div>

          {/* Right Question Navigator Panel */}
          <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Question Navigator
            </h2>
            <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto pr-1">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const hasAns = (answers[q.id]?.length ?? 0) > 0;
                const flagged = flaggedIds.includes(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Jump to question ${idx + 1}${flagged ? ', flagged' : ''}${hasAns ? ', answered' : ''}`}
                    className={`relative h-10 rounded-lg font-mono text-xs font-semibold tabular-nums border transition-colors ${
                      isCurrent
                        ? 'border-blue-600 bg-blue-700 text-white'
                        : hasAns
                        ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    {idx + 1}
                    {flagged && (
                      <span
                        className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Answered: {answeredCount}</span>
              <span>Unanswered: {questions.length - answeredCount}</span>
              <span>Flagged: {flaggedIds.length}</span>
            </div>
          </aside>
        </div>

        {/* Clean Submit Confirmation Modal */}
        {showSubmitConfirm && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-mock-heading"
          >
            <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h2
                id="submit-mock-heading"
                className="text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                Submit timed mock for verdict?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                You answered{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {answeredCount}/{questions.length}
                </span>{' '}
                questions ({flaggedIds.length} flagged). Unanswered questions are scored as incorrect, and missed items will be added to your Retrieval Queue.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Continue Exam
                </button>
                <button
                  type="button"
                  onClick={finalizeMock}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Grade &amp; Issue Verdict
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // VERDICT REPORT & READINESS CERTIFICATE
  if (phase === 'report' && activeAttempt) {
    const verdict = activeAttempt.verdict;
    const attemptQuestions = activeAttempt.questionIds
      .map((id) => track.questions.find((q) => q.id === id))
      .filter((q): q is Question => Boolean(q));

    const pacing = computeDomainPacing(
      track,
      attemptQuestions,
      activeAttempt.timeSpentByQuestion
    );

    const reviewedQuestions =
      reviewFilter === 'missed'
        ? attemptQuestions.filter(
            (q) => !isQuestionCorrect(q, activeAttempt.answers[q.id])
          )
        : attemptQuestions;

    const isReady = verdict.tier === 'ready';
    const isClose = verdict.tier === 'close';

    return (
      <div className="space-y-8">
        {/* Verdict Summary Banner */}
        <section
          className={`rounded-xl border p-6 sm:p-8 space-y-5 ${
            isReady
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20'
              : isClose
              ? 'border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20'
              : 'border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                {track.code} Readiness Verdict · {new Date(activeAttempt.completedAt).toLocaleString()}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {isReady ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-700 dark:text-emerald-400" />
                ) : isClose ? (
                  <AlertTriangle className="w-7 h-7 text-amber-700 dark:text-amber-400" />
                ) : (
                  <XCircle className="w-7 h-7 text-rose-700 dark:text-rose-400" />
                )}
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  {verdict.label}
                </h1>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 max-w-2xl leading-relaxed">
                {verdict.nextAction}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 px-5 py-4 text-right shrink-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Weighted Score ({track.vendor})
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                {verdict.reportedVendorScore}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Raw {verdict.rawCorrect}/{verdict.rawTotal} ({verdict.rawPct}%) · Bar {verdict.passMarkReferencePct}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {isReady && verdict.certificateId && (
              <button
                type="button"
                onClick={() => setShowCertificate((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <Award className="w-4 h-4" />
                <span>
                  {showCertificate ? 'Hide Readiness Certificate' : 'Show Readiness Certificate'}
                </span>
              </button>
            )}
            {verdict.weakestDomain && (
              <button
                type="button"
                onClick={() => onDrillDomain(verdict.weakestDomain!.domainId)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Drill {verdict.weakestDomain.domainName} →
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhase('briefing')}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Take Another Timed Mock
            </button>
            <button
              type="button"
              onClick={onBackToDashboard}
              className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              Back to Dashboard
            </button>
          </div>
        </section>

        {/* Verifiable Readiness Certificate (Shown only on Ready verdict) */}
        {showCertificate && isReady && verdict.certificateId && (
          <section
            aria-label="Readiness Certificate"
            className="rounded-xl border-2 border-slate-900 dark:border-slate-200 bg-white dark:bg-slate-900 p-8 sm:p-10 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>CERTFORGE TIMED MOCK VERDICT RECORD</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                  Readiness Certificate — {track.code}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {track.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Record</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Learner</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {learnerName}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Weighted Score</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                  {verdict.reportedVendorScore} ({verdict.weightedPct}%)
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Issued Date</div>
                <div className="font-mono text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                  {new Date(activeAttempt.completedAt).toLocaleDateString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Verification ID</div>
                <div className="font-mono text-xs text-slate-900 dark:text-slate-100 mt-1">
                  {verdict.certificateId}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
              This certificate records a timed, blueprint-weighted practice mock completed on CertForge. It is not issued by {track.vendor} and is not an official certification credential.
            </p>
          </section>
        )}

        {/* Domain Gap Table */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Domain-by-Domain Gap Analysis
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              Pass reference: {verdict.passMarkReferencePct}%
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-5 font-medium">Domain</th>
                  <th className="py-3 px-4 font-medium text-right">Weight</th>
                  <th className="py-3 px-4 font-medium text-right">Items</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-5 font-medium text-right">Gap to Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {verdict.domainBreakdown.map((row) => (
                  <tr key={row.domainId}>
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {row.domainCode}. {row.domainName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {row.weightPct}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {row.correct}/{row.total}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {row.total > 0 ? `${row.scorePct}%` : '—'}
                    </td>
                    <td
                      className={`py-3 px-5 text-right font-mono text-xs font-semibold tabular-nums ${
                        row.total === 0
                          ? 'text-slate-400'
                          : row.gapToPass >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {row.total === 0
                        ? 'Untested'
                        : `${row.gapToPass >= 0 ? '+' : ''}${row.gapToPass}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Per-Domain Pacing & Time-Sink Telemetry */}
        {pacing.domains.length > 0 && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pacing &amp; Time-Sink Telemetry
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Target pace: {pacing.targetSecondsPerItem}s / question
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pacing.domains.map((row) => (
                <div
                  key={row.domainId}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {row.domainCode}. {row.domainName}
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {row.itemCount} item{row.itemCount === 1 ? '' : 's'}
                    </span>
                    <span
                      className={
                        row.isTimeSink
                          ? 'font-semibold text-amber-700 dark:text-amber-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }
                    >
                      {row.avgSeconds}s avg{' '}
                      {row.isTimeSink ? '· Time Sink' : '· On pace'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {pacing.slowestQuestion && (
              <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                Slowest item ({pacing.slowestQuestion.seconds}s):{' '}
                <span className="text-slate-800 dark:text-slate-200">
                  {pacing.slowestQuestion.question.prompt.slice(0, 120)}
                  {pacing.slowestQuestion.question.prompt.length > 120 ? '...' : ''}
                </span>
              </div>
            )}
          </section>
        )}

        {/* Per-Option Rationale Question Review */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Worked Per-Option Review ({reviewedQuestions.length} items)
            </h2>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  reviewFilter === 'all'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All ({attemptQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('missed')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  reviewFilter === 'missed'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Missed Only ({verdict.rawTotal - verdict.rawCorrect})
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {reviewedQuestions.map((q, idx) => {
              const userPicked = activeAttempt.answers[q.id] ?? [];
              const correct = isQuestionCorrect(q, userPicked);
              const qDomain = track.domains.find((d) => d.id === q.domainId);
              const spentSec = activeAttempt.timeSpentByQuestion?.[q.id];
              return (
                <article
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        correct
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {correct ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      <span>
                        Item {idx + 1} · {correct ? 'Correct' : 'Missed — Added to Retrieval Queue'}
                        {spentSec ? ` · ${spentSec}s` : ''}
                      </span>
                    </span>
                    <a
                      href={q.docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-700 dark:hover:text-blue-400"
                    >
                      <span>{q.docLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-sm sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                    {q.prompt}
                  </p>

                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const isRight = q.correctIndices.includes(oIdx);
                      const wasPicked = userPicked.includes(oIdx);
                      return (
                        <div
                          key={oIdx}
                          className={`rounded-lg border px-4 py-3 text-sm space-y-1 ${
                            isRight
                              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20'
                              : wasPicked
                              ? 'border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20'
                              : 'border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {String.fromCharCode(65 + oIdx)}. {opt}
                            </span>
                            <span className="font-mono text-[11px] shrink-0 text-slate-500 dark:text-slate-400">
                              {isRight
                                ? wasPicked
                                  ? 'Correct · Your choice'
                                  : 'Correct answer'
                                : wasPicked
                                ? 'Your choice'
                                : ''}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {q.optionReasons[oIdx]}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-semibold text-amber-800 dark:text-amber-400">
                      Exam Trap:{' '}
                    </span>
                    {q.examTrap}
                  </div>

                  {!correct && (
                    <MistakeCoachPanel
                      examCode={track.code}
                      domainName={qDomain?.name ?? track.shortTitle}
                      question={q}
                      userIndices={userPicked}
                    />
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return null;
}
