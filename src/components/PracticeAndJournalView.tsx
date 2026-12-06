import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  Search,
  Shuffle,
  Target,
  XCircle,
} from 'lucide-react';
import { isQuestionCorrect } from '../engine/readiness';
import { MistakeCoachPanel } from './MistakeCoachPanel';
import type {
  ExamTrack,
  MisconceptionTag,
  MistakeEntry,
  Question,
  UserState,
} from '../types';

interface PracticeAndJournalViewProps {
  activeTrack: ExamTrack;
  userState: UserState;
  initialMode: 'drill' | 'retrieval';
  initialDomainId?: string;
  onRecordPracticeAnswer: (question: Question, correct: boolean) => void;
  onUpdateMistakeMeta: (
    questionId: string,
    patch: { misconceptionTag?: MisconceptionTag; note?: string }
  ) => void;
  onResolveRetrievalCheck: (questionId: string, passed: boolean) => void;
}

const MISCONCEPTION_TAGS: MisconceptionTag[] = [
  'Misread requirement',
  'Confused two services',
  'Missed scope or limit',
  'Rushed elimination',
];

export function PracticeAndJournalView({
  activeTrack,
  userState,
  initialMode,
  initialDomainId,
  onRecordPracticeAnswer,
  onUpdateMistakeMeta,
  onResolveRetrievalCheck,
}: PracticeAndJournalViewProps) {
  const [subTab, setSubTab] = useState<'drill' | 'retrieval'>(initialMode);
  const [domainFilter, setDomainFilter] = useState<string>(initialDomainId ?? 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [drillIdx, setDrillIdx] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);

  // Retrieval inline re-test state
  const [activeRetrievalId, setActiveRetrievalId] = useState<string | null>(null);
  const [retrievalSelected, setRetrievalSelected] = useState<number[]>([]);
  const [retrievalResult, setRetrievalResult] = useState<'idle' | 'pass' | 'fail'>(
    'idle'
  );

  useEffect(() => {
    setSubTab(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setDomainFilter(initialDomainId ?? 'all');
    setSearchQuery('');
    setShuffleSeed(0);
    setDrillIdx(0);
    setSelectedIndices([]);
    setChecked(false);
  }, [activeTrack.id, initialDomainId]);

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = activeTrack.questions.filter((item) => {
      if (domainFilter !== 'all' && item.domainId !== domainFilter) return false;
      if (!q) return true;
      return (
        item.prompt.toLowerCase().includes(q) ||
        item.options.some((o) => o.toLowerCase().includes(q)) ||
        item.explanation.toLowerCase().includes(q)
      );
    });

    if (shuffleSeed === 0) return base;
    const copy = [...base];
    let state = shuffleSeed;
    for (let i = copy.length - 1; i > 0; i--) {
      state = (state * 1664525 + 1013904223) >>> 0;
      const j = state % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [activeTrack.questions, domainFilter, searchQuery, shuffleSeed]);

  const safeIdx =
    filteredQuestions.length > 0 ? Math.min(drillIdx, filteredQuestions.length - 1) : 0;
  const currentQuestion = filteredQuestions[safeIdx];

  const trackMistakes: Array<{ entry: MistakeEntry; question: Question }> = useMemo(() => {
    return Object.values(userState.mistakes)
      .filter((m) => m.examId === activeTrack.id)
      .map((entry) => {
        const question = activeTrack.questions.find((q) => q.id === entry.questionId);
        return question ? { entry, question } : null;
      })
      .filter((x): x is { entry: MistakeEntry; question: Question } => Boolean(x))
      .sort((a, b) => Number(a.entry.resolved) - Number(b.entry.resolved));
  }, [userState.mistakes, activeTrack]);

  const openMistakesCount = trackMistakes.filter((m) => !m.entry.resolved).length;

  const handleToggleOption = (idx: number) => {
    if (checked || !currentQuestion) return;
    if (currentQuestion.multiSelect) {
      setSelectedIndices((prev) =>
        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
      );
    } else {
      setSelectedIndices([idx]);
    }
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || selectedIndices.length === 0) return;
    const correct = isQuestionCorrect(currentQuestion, selectedIndices);
    setChecked(true);
    onRecordPracticeAnswer(currentQuestion, correct);
  };

  const handleStepQuestion = (delta: number) => {
    if (filteredQuestions.length === 0) return;
    setDrillIdx(
      (prev) => (prev + delta + filteredQuestions.length) % filteredQuestions.length
    );
    setSelectedIndices([]);
    setChecked(false);
  };

  const handleShuffle = () => {
    setShuffleSeed((s) => (s === 0 ? (Date.now() % 100000) + 1 : s + 997));
    setDrillIdx(0);
    setSelectedIndices([]);
    setChecked(false);
  };

  const handleSubmitRetrieval = (q: Question) => {
    const passed = isQuestionCorrect(q, retrievalSelected);
    setRetrievalResult(passed ? 'pass' : 'fail');
    onResolveRetrievalCheck(q.id, passed);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {activeTrack.code} · Active Retrieval &amp; Error Correction
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Practice Drills &amp; Mistake Journal
          </h1>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start sm:self-auto"
          role="tablist"
          aria-label="Practice mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'drill'}
            onClick={() => setSubTab('drill')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'drill'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Domain Drill</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'retrieval'}
            onClick={() => setSubTab('retrieval')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'retrieval'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Mistake Journal ({openMistakesCount} due)</span>
          </button>
        </div>
      </header>

      {subTab === 'drill' ? (
        <div className="space-y-5">
          {/* Domain Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDomainFilter('all');
                setDrillIdx(0);
                setSelectedIndices([]);
                setChecked(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                domainFilter === 'all'
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All Domains ({activeTrack.questions.length.toLocaleString()})
            </button>
            {activeTrack.domains.map((domain) => {
              const count = activeTrack.questions.filter(
                (q) => q.domainId === domain.id
              ).length;
              const active = domainFilter === domain.id;
              return (
                <button
                  key={domain.id}
                  type="button"
                  onClick={() => {
                    setDomainFilter(domain.id);
                    setDrillIdx(0);
                    setSelectedIndices([]);
                    setChecked(false);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {domain.code}. {domain.name} ({count})
                </button>
              );
            })}
          </div>

          {/* Bank Search & Shuffle Bar */}
          <div className="max-w-3xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setDrillIdx(0);
                  setSelectedIndices([]);
                  setChecked(false);
                }}
                placeholder="Filter scenarios by keyword (e.g. RBAC, peering, KMS)..."
                aria-label="Filter practice scenarios by keyword"
                className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>

            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle Bank</span>
            </button>
          </div>

          {currentQuestion ? (
            <div className="max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400 pb-4 border-b border-slate-100 dark:border-slate-800">
                <span className="tabular-nums">
                  Scenario {safeIdx + 1} of {filteredQuestions.length.toLocaleString()}
                  {currentQuestion.multiSelect
                    ? ` · Select ${currentQuestion.correctIndices.length} (strict)`
                    : ' · Single select'}
                </span>
                <span>Untimed Drill (does not alter mock verdict)</span>
              </div>

              <p className="text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                {currentQuestion.prompt}
              </p>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = selectedIndices.includes(idx);
                  const isRight = currentQuestion.correctIndices.includes(idx);
                  const letter = String.fromCharCode(65 + idx);

                  let toneClass =
                    'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700';
                  if (checked) {
                    if (isRight) {
                      toneClass =
                        'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/25';
                    } else if (isSelected) {
                      toneClass =
                        'border-rose-300 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/25';
                    }
                  } else if (isSelected) {
                    toneClass =
                      'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 dark:border-blue-500';
                  }

                  return (
                    <div
                      key={idx}
                      className={`rounded-lg border transition-colors ${toneClass}`}
                    >
                      <button
                        type="button"
                        disabled={checked}
                        onClick={() => handleToggleOption(idx)}
                        className="w-full text-left px-4 py-3.5 flex items-start gap-3"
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
                        <div className="space-y-1 flex-1">
                          <div className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                            {opt}
                          </div>
                          {checked && (
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                              {currentQuestion.optionReasons[idx]}
                            </p>
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>

              {checked && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    {isQuestionCorrect(currentQuestion, selectedIndices) ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-800 dark:text-emerald-300">
                          Correct
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                        <span className="text-rose-800 dark:text-rose-300">
                          Missed — Logged to your Retrieval Queue &amp; Mistake Journal
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-400">
                    Exam Trap: {currentQuestion.examTrap}
                  </p>
                  <a
                    href={currentQuestion.docUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline pt-1"
                  >
                    <span>Official Source: {currentQuestion.docLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepQuestion(-1)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepQuestion(1)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>Skip</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {!checked ? (
                  <button
                    type="button"
                    disabled={selectedIndices.length === 0}
                    onClick={handleCheckAnswer}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-lg transition-colors"
                  >
                    Check Answer &amp; Reveal Per-Option Reasons
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStepQuestion(1)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg transition-colors"
                  >
                    Next Scenario →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No scenarios match &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDomainFilter('all');
                }}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Clear drill filters
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Retrieval Queue & Mistake Journal */
        <div className="space-y-4">
          {trackMistakes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Retrieval Queue Clear for {activeTrack.code}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Any question you miss in a Timed Mock or Domain Drill automatically enters this journal so you can diagnose the misconception and clear it through spaced retrieval.
              </p>
            </div>
          ) : (
            trackMistakes.map(({ entry, question }) => {
              const domain = activeTrack.domains.find((d) => d.id === question.domainId);
              const isTesting = activeRetrievalId === question.id;

              return (
                <article
                  key={question.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span>{domain?.code} · {domain?.name}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          entry.resolved
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-amber-700 dark:text-amber-400 font-semibold'
                        }
                      >
                        {entry.resolved
                          ? 'Resolved (2/2 retrievals)'
                          : `Due · ${entry.consecutiveCorrect}/2 correct retrievals`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (isTesting) {
                          setActiveRetrievalId(null);
                        } else {
                          setActiveRetrievalId(question.id);
                          setRetrievalSelected([]);
                          setRetrievalResult('idle');
                        }
                      }}
                      className="text-xs font-sans font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      {isTesting ? 'Close Retrieval Check' : 'Run Retrieval Check →'}
                    </button>
                  </div>

                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                    {question.prompt}
                  </p>

                  {isTesting ? (
                    <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-3">
                      <div className="text-xs font-mono text-blue-800 dark:text-blue-300">
                        Active Retrieval Check{' '}
                        {question.multiSelect
                          ? `(Select ${question.correctIndices.length})`
                          : '(Single select)'}
                      </div>
                      <div className="space-y-2">
                        {question.options.map((opt, oIdx) => {
                          const picked = retrievalSelected.includes(oIdx);
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={retrievalResult !== 'idle'}
                              onClick={() => {
                                if (question.multiSelect) {
                                  setRetrievalSelected((prev) =>
                                    prev.includes(oIdx)
                                      ? prev.filter((x) => x !== oIdx)
                                      : [...prev, oIdx]
                                  );
                                } else {
                                  setRetrievalSelected([oIdx]);
                                }
                              }}
                              className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors ${
                                picked
                                  ? 'border-blue-600 bg-blue-600/10 text-slate-900 dark:text-white'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {String.fromCharCode(65 + oIdx)}. {opt}
                            </button>
                          );
                        })}
                      </div>

                      {retrievalResult === 'idle' ? (
                        <button
                          type="button"
                          disabled={retrievalSelected.length === 0}
                          onClick={() => handleSubmitRetrieval(question)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-md"
                        >
                          Verify Recall
                        </button>
                      ) : (
                        <div className="text-xs font-medium space-y-1">
                          <div
                            className={
                              retrievalResult === 'pass'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }
                          >
                            {retrievalResult === 'pass'
                              ? '✓ Retrieval succeeded! Streak incremented toward resolution.'
                              : '✕ Missed again — streak reset to 0/2. Review the trap below.'}
                          </div>
                          <p className="text-slate-600 dark:text-slate-300">
                            {question.explanation}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Misconception Tagging & Personal Reflection */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-5 space-y-1.5">
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Root Misconception
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {MISCONCEPTION_TAGS.map((tag) => {
                          const active = entry.misconceptionTag === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                onUpdateMistakeMeta(question.id, {
                                  misconceptionTag: tag,
                                })
                              }
                              className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                                active
                                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="md:col-span-7 space-y-1.5">
                      <label
                        htmlFor={`mistake-note-${question.id}`}
                        className="text-xs font-medium text-slate-600 dark:text-slate-400"
                      >
                        Error-to-Insight Note
                      </label>
                      <input
                        id={`mistake-note-${question.id}`}
                        type="text"
                        value={entry.note}
                        onChange={(e) =>
                          onUpdateMistakeMeta(question.id, { note: e.target.value })
                        }
                        placeholder="What single rule prevents this mistake next time?"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                      />
                    </div>
                  </div>

                  {/* On-Demand Gemini Mistake Coach & Lookalike Scenario Generator */}
                  <MistakeCoachPanel
                    examCode={activeTrack.code}
                    domainName={domain?.name ?? activeTrack.shortTitle}
                    question={question}
                  />
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
