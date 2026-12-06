import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { computeExamCadence } from '../engine/readiness';
import { isCardDue } from '../engine/srs';
import { generateAdaptiveStudyPlan } from '../engine/studyPlan';
import type { ExamTrack, MockAttempt, StudyPlanTask, UserState } from '../types';

interface DashboardViewProps {
  activeTrack: ExamTrack;
  userState: UserState;
  catalogCount: number;
  onStartMock: () => void;
  onOpenStudy: (opts?: { tab?: 'lessons' | 'labs'; domainId?: string; labId?: string }) => void;
  onOpenPractice: (mode: 'drill' | 'retrieval', domainId?: string) => void;
  onOpenFlashcards: () => void;
  onOpenCatalog: () => void;
  onInspectAttempt: (attempt: MockAttempt) => void;
  onUpdateTargetDate: (examId: string, dateIso: string) => void;
}

export function DashboardView({
  activeTrack,
  userState,
  catalogCount,
  onStartMock,
  onOpenStudy,
  onOpenPractice,
  onOpenFlashcards,
  onOpenCatalog,
  onInspectAttempt,
  onUpdateTargetDate,
}: DashboardViewProps) {
  const trackAttempts = userState.mockAttempts
    .filter((a) => a.examId === activeTrack.id)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));

  const latestAttempt = trackAttempts[0] ?? null;
  const latestVerdict = latestAttempt?.verdict ?? null;

  const targetDate = userState.examTargetDates[activeTrack.id] ?? '';
  const cadence = computeExamCadence(targetDate);

  const dueMistakes = Object.values(userState.mistakes).filter(
    (m) => m.examId === activeTrack.id && !m.resolved
  );
  const dueFlashcards = activeTrack.flashcards.filter((card) =>
    isCardDue(userState.flashcardStates[card.id])
  );
  const completedLessonsCount = activeTrack.lessons.filter((l) =>
    userState.completedLessonIds.includes(l.id)
  ).length;
  const completedLabsCount = activeTrack.labs.filter((lab) =>
    userState.completedLabIds.includes(lab.id)
  ).length;

  const verdictStyle =
    latestVerdict?.tier === 'ready'
      ? {
          icon: CheckCircle2,
          color: 'text-emerald-700 dark:text-emerald-400',
          bar: 'bg-emerald-600 dark:bg-emerald-500',
          border: 'border-emerald-200 dark:border-emerald-900/60',
          tint: 'bg-emerald-50/60 dark:bg-emerald-950/20',
        }
      : latestVerdict?.tier === 'close'
      ? {
          icon: AlertTriangle,
          color: 'text-amber-700 dark:text-amber-400',
          bar: 'bg-amber-500',
          border: 'border-amber-200 dark:border-amber-900/60',
          tint: 'bg-amber-50/60 dark:bg-amber-950/20',
        }
      : {
          icon: XCircle,
          color: 'text-rose-700 dark:text-rose-400',
          bar: 'bg-rose-600',
          border: 'border-slate-200 dark:border-slate-800',
          tint: 'bg-white dark:bg-slate-900',
        };

  const VerdictIcon = verdictStyle.icon;
  const displayedLabs = activeTrack.labs.slice(0, 5);

  const [selectedPlanDay, setSelectedPlanDay] = useState(0);
  const studyPlan = useMemo(
    () =>
      generateAdaptiveStudyPlan({
        track: activeTrack,
        latestVerdict,
        completedLessonIds: userState.completedLessonIds,
        completedLabIds: userState.completedLabIds,
        dueMistakesCount: dueMistakes.length,
        dueFlashcardsCount: dueFlashcards.length,
        dailyGoalMinutes: userState.dailyGoalMinutes,
      }),
    [
      activeTrack,
      latestVerdict,
      userState.completedLessonIds,
      userState.completedLabIds,
      dueMistakes.length,
      dueFlashcards.length,
      userState.dailyGoalMinutes,
    ]
  );

  const activeDayPlan = studyPlan[selectedPlanDay] ?? studyPlan[0];

  const handleLaunchPlanTask = (task: StudyPlanTask) => {
    if (task.kind === 'lesson') {
      onOpenStudy({ tab: 'lessons', domainId: task.domainId });
    } else if (task.kind === 'lab') {
      onOpenStudy({ tab: 'labs', domainId: task.domainId, labId: task.labId });
    } else if (task.kind === 'drill') {
      onOpenPractice('drill', task.domainId);
    } else if (task.kind === 'retrieval') {
      onOpenPractice('retrieval');
    } else if (task.kind === 'flashcards') {
      onOpenFlashcards();
    } else if (task.kind === 'mock') {
      onStartMock();
    }
  };

  return (
    <div className="space-y-8">
      {/* Active Track Header Row */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
              {activeTrack.vendor}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeTrack.level}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {activeTrack.questions.length.toLocaleString()} verified scenarios
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Pass mark: {activeTrack.passMark.label}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            {activeTrack.code}: {activeTrack.shortTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="whitespace-nowrap">Exam date</span>
            <input
              type="date"
              aria-label="Target exam date"
              value={targetDate}
              onChange={(e) => onUpdateTargetDate(activeTrack.id, e.target.value)}
              className="font-mono text-xs bg-transparent text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={onOpenCatalog}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Switch Track ({catalogCount})
          </button>
        </div>
      </section>

      {/* Primary Focal Anchor: Readiness Verdict Card */}
      <section
        className={`rounded-xl border ${verdictStyle.border} ${verdictStyle.tint} p-6 sm:p-8`}
        aria-label="Readiness Verdict"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Current Readiness Verdict</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {latestAttempt
                  ? `Last timed mock ${new Date(latestAttempt.completedAt).toLocaleDateString()}`
                  : 'No timed mock recorded yet'}
              </span>
            </div>

            {latestVerdict ? (
              <>
                <div className="flex flex-wrap items-baseline gap-4">
                  <div
                    className={`inline-flex items-center gap-2 text-2xl sm:text-3xl font-bold tracking-tight ${verdictStyle.color}`}
                  >
                    <VerdictIcon className="w-7 h-7 shrink-0" />
                    <span>{latestVerdict.label}</span>
                  </div>
                  <span className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {latestVerdict.reportedVendorScore}
                  </span>
                </div>

                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl">
                  {latestVerdict.nextAction}
                </p>

                {cadence && (
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                    {cadence.summary}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  {latestVerdict.weakestDomain && latestVerdict.tier !== 'ready' ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPractice('drill', latestVerdict.weakestDomain?.domainId)
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Drill {latestVerdict.weakestDomain.domainName}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onInspectAttempt(latestAttempt)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Award className="w-4 h-4" />
                      <span>View Readiness Certificate</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onStartMock}
                    className="px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Re-run Blueprint Mock
                  </button>

                  <button
                    type="button"
                    onClick={() => onInspectAttempt(latestAttempt)}
                    className="px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Inspect Full Breakdown
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Take a baseline timed mock to earn your {activeTrack.code} verdict
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  A verdict is issued strictly from a timed, blueprint-weighted mock scored against{' '}
                  {activeTrack.vendor}&apos;s pass-mark standard ({activeTrack.passMark.label}) — never
                  from untimed lesson quizzes. Avoid risking a ${activeTrack.retakeFeeUsd} retake fee.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onStartMock}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Start Blueprint Mock</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStudy()}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Browse Study Studio First
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Right Column: Weighted Domain Breakdown */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Blueprint Domain Mastery
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Target {activeTrack.passMark.referencePct}%
              </span>
            </div>

            <div className="space-y-3.5 max-h-64 overflow-y-auto pr-1">
              {activeTrack.domains.map((domain) => {
                const stats = latestVerdict?.domainBreakdown.find(
                  (d) => d.domainId === domain.id
                );
                const pct = stats ? stats.scorePct : 0;
                const ref = activeTrack.passMark.referencePct;
                const isPassing = stats ? pct >= ref : false;
                const isClose = stats ? pct >= ref - 10 && pct < ref : false;

                return (
                  <div key={domain.id} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenStudy({ tab: 'lessons', domainId: domain.id })}
                        className="font-medium text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 text-left truncate transition-colors"
                      >
                        {domain.code}. {domain.name}
                      </button>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        {stats ? `${pct}%` : '—'} · {domain.weightPct}% wt
                      </span>
                    </div>
                    <div className="relative h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          !stats
                            ? 'bg-slate-300 dark:bg-slate-700'
                            : isPassing
                            ? 'bg-emerald-600 dark:bg-emerald-500'
                            : isClose
                            ? 'bg-amber-500'
                            : 'bg-rose-600 dark:bg-rose-500'
                        }`}
                        style={{ width: `${stats ? Math.max(pct, 4) : 0}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-slate-900/40 dark:bg-white/50"
                        style={{ left: `${ref}%` }}
                        title={`Pass benchmark: ${ref}%`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
              {activeTrack.passMark.explanation}
            </p>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Operational Metrics Strip */}
      <section
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        aria-label="Study Queue Summary"
      >
        <button
          type="button"
          onClick={() => onOpenPractice('retrieval')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-400 dark:hover:border-blue-600 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Retrieval Due Queue</span>
            <RotateCcw className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {dueMistakes.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              missed items to clear
            </span>
          </div>
          <p className="mt-2 text-xs text-blue-700 dark:text-blue-400 font-medium">
            Open Mistake Journal →
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenFlashcards}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-400 dark:hover:border-blue-600 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>SM-2 Flashcards Due</span>
            <Layers className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {dueFlashcards.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              of {activeTrack.flashcards.length} cards ready
            </span>
          </div>
          <p className="mt-2 text-xs text-blue-700 dark:text-blue-400 font-medium">
            Review Deck →
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenStudy()}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-400 dark:hover:border-blue-600 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Lessons &amp; Hands-on Labs</span>
            <BookOpen className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {completedLessonsCount}/{activeTrack.lessons.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              lessons · {completedLabsCount}/{activeTrack.labs.length} labs
            </span>
          </div>
          <p className="mt-2 text-xs text-blue-700 dark:text-blue-400 font-medium">
            Continue Study Studio →
          </p>
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Daily Cadence &amp; Retake Anchor</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {userState.streakDays}d
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              streak · {userState.minutesStudiedToday}/{userState.dailyGoalMinutes}m today
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            Official retake cost: ${activeTrack.retakeFeeUsd}
          </p>
        </div>
      </section>

      {/* 7-Day Adaptive Study Schedule */}
      {activeDayPlan && (
        <section
          aria-label="7-Day Adaptive Study Plan"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                7-Day Adaptive Study Schedule
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Auto-prioritized around your weakest blueprint domains, due mistakes, and timed mock cadence.
              </p>
            </div>

            <div
              className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto"
              role="tablist"
              aria-label="Study plan days"
            >
              {studyPlan.map((day) => {
                const active = day.dayOffset === selectedPlanDay;
                return (
                  <button
                    key={day.dayOffset}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedPlanDay(day.dayOffset)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {day.dateLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Focus: {activeDayPlan.focusLabel}
            </span>
            <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              ~{activeDayPlan.totalMinutes} min planned · {activeDayPlan.tasks.length} tasks
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activeDayPlan.tasks.map((task) => (
              <div
                key={task.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {task.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {task.detail}
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {task.estMinutes} min
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLaunchPlanTask(task)}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    Start →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Split: Recent Mock History + Hands-on CLI Labs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recorded Timed Mock Verdicts
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {trackAttempts.length} attempt{trackAttempts.length === 1 ? '' : 's'}
            </span>
          </div>

          {trackAttempts.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No mocks recorded for {activeTrack.code} yet.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Timed blueprint mocks measure domain gaps accurately before booking.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {trackAttempts.map((attempt) => (
                <div
                  key={attempt.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                      <span>{attempt.verdict.label}</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {attempt.verdict.reportedVendorScore}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {new Date(attempt.completedAt).toLocaleDateString()} ·{' '}
                      {attempt.verdict.rawCorrect}/{attempt.verdict.rawTotal} correct ·{' '}
                      {Math.max(1, Math.round(attempt.elapsedSeconds / 60))}m
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectAttempt(attempt)}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    Open Report →
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Hands-on CLI Scenarios ({activeTrack.labs.length})
            </h2>
            <Terminal className="w-4 h-4 text-slate-400" />
          </div>

          {activeTrack.labs.length === 0 ? (
            <div className="p-6 text-center space-y-2.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No CLI sandbox labs for {activeTrack.code} yet.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Drill its {activeTrack.questions.length.toLocaleString()} verified scenarios or study all {activeTrack.lessons.length} blueprint lessons.
              </p>
              <button
                type="button"
                onClick={() => onOpenPractice('drill')}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
              >
                Open Domain Drill →
              </button>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedLabs.map((lab) => {
                  const done = userState.completedLabIds.includes(lab.id);
                  return (
                    <div
                      key={lab.id}
                      className="px-5 py-4 flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {lab.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {lab.estMinutes} min · {lab.steps.length} step
                          {lab.steps.length === 1 ? '' : 's'} ·{' '}
                          {done ? 'Completed' : 'Ready to launch'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenStudy({ tab: 'labs', domainId: lab.domainId, labId: lab.id })
                        }
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 pt-0.5"
                      >
                        {done ? 'Replay Lab' : 'Launch Lab'} →
                      </button>
                    </div>
                  );
                })}
              </div>
              {activeTrack.labs.length > displayedLabs.length && (
                <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                  <button
                    type="button"
                    onClick={() => onOpenStudy({ tab: 'labs' })}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    View all {activeTrack.labs.length} CLI labs in Study Studio →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
