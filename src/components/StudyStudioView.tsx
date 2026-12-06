import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  PlayCircle,
  RotateCcw,
  Save,
  Terminal,
} from 'lucide-react';
import type { ExamTrack, LabScenario, Lesson, UserState } from '../types';
import { ConceptDiagram } from './ConceptDiagram';
import { MarkdownLessonBody } from './MarkdownLessonBody';

interface StudyStudioViewProps {
  activeTrack: ExamTrack;
  userState: UserState;
  initialTab?: 'lessons' | 'labs';
  initialDomainId?: string;
  initialLabId?: string;
  onToggleLessonComplete: (lessonId: string) => void;
  onSaveLessonNote: (lessonId: string, note: string) => void;
  onCompleteLab: (labId: string) => void;
  onPracticeDomain: (domainId: string) => void;
}

export function StudyStudioView({
  activeTrack,
  userState,
  initialTab = 'lessons',
  initialDomainId,
  initialLabId,
  onToggleLessonComplete,
  onSaveLessonNote,
  onCompleteLab,
  onPracticeDomain,
}: StudyStudioViewProps) {
  const sortedLessons = useMemo(
    () =>
      [...activeTrack.lessons].sort((a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true })
      ),
    [activeTrack.lessons]
  );

  const [studioTab, setStudioTab] = useState<'lessons' | 'labs'>(initialTab);
  const [domainFilter, setDomainFilter] = useState<string>(initialDomainId ?? 'all');

  const visibleLessons = useMemo(() => {
    if (domainFilter === 'all') return sortedLessons;
    return sortedLessons.filter((l) => l.domainId === domainFilter);
  }, [sortedLessons, domainFilter]);

  const initialLesson =
    (initialDomainId
      ? sortedLessons.find((l) => l.domainId === initialDomainId)
      : null) ?? sortedLessons[0];

  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    initialLesson?.id ?? ''
  );
  const [selectedLabId, setSelectedLabId] = useState<string>(
    initialLabId ?? activeTrack.labs[0]?.id ?? ''
  );

  // Sync selection when switching tracks or launching a specific lab
  useEffect(() => {
    setStudioTab(initialTab);
  }, [initialTab, initialLabId]);

  useEffect(() => {
    setDomainFilter(initialDomainId ?? 'all');
    const ordered = [...activeTrack.lessons].sort((a, b) =>
      a.code.localeCompare(b.code, undefined, { numeric: true })
    );
    const match = initialDomainId
      ? ordered.find((l) => l.domainId === initialDomainId)
      : null;
    setSelectedLessonId((match ?? ordered[0])?.id ?? '');
    setSelectedLabId(
      (initialLabId && activeTrack.labs.some((l) => l.id === initialLabId)
        ? initialLabId
        : activeTrack.labs[0]?.id) ?? ''
    );
  }, [activeTrack.id, initialDomainId, initialLabId, activeTrack.lessons, activeTrack.labs]);

  const currentLesson: Lesson | undefined =
    visibleLessons.find((l) => l.id === selectedLessonId) ?? visibleLessons[0];

  const currentLab: LabScenario | undefined =
    activeTrack.labs.find((l) => l.id === selectedLabId) ?? activeTrack.labs[0];

  const [noteDraft, setNoteDraft] = useState<string>('');
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);

  useEffect(() => {
    if (currentLesson) {
      setNoteDraft(userState.lessonNotes[currentLesson.id] ?? '');
      setNoteSavedFlash(false);
    }
  }, [currentLesson?.id, userState.lessonNotes]);

  // Interactive Lab runner state
  const [labStepIndex, setLabStepIndex] = useState(0);
  const [labHistory, setLabHistory] = useState<
    Array<{ command: string; output: string; isCorrect: boolean; feedback: string }>
  >([]);
  const [stepSolved, setStepSolved] = useState(false);

  useEffect(() => {
    setLabStepIndex(0);
    setLabHistory([]);
    setStepSolved(false);
    setScriptCopied(false);
  }, [currentLab?.id]);

  const handleSaveNote = () => {
    if (!currentLesson) return;
    onSaveLessonNote(currentLesson.id, noteDraft);
    setNoteSavedFlash(true);
    window.setTimeout(() => setNoteSavedFlash(false), 1800);
  };

  const handleCopyScript = async () => {
    if (!currentLab?.scriptCode) return;
    try {
      await navigator.clipboard.writeText(currentLab.scriptCode);
      setScriptCopied(true);
      window.setTimeout(() => setScriptCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleRunLabOption = (optionId: string) => {
    if (!currentLab) return;
    const step = currentLab.steps[labStepIndex];
    const opt = step?.options.find((o) => o.id === optionId);
    if (!opt) return;

    setLabHistory((prev) => [
      ...prev,
      {
        command: opt.command,
        output: opt.output,
        isCorrect: opt.isCorrect,
        feedback: opt.feedback,
      },
    ]);

    if (opt.isCorrect) {
      setStepSolved(true);
      if (labStepIndex === currentLab.steps.length - 1) {
        onCompleteLab(currentLab.id);
      }
    }
  };

  const handleNextLabStep = () => {
    if (!currentLab) return;
    if (labStepIndex + 1 < currentLab.steps.length) {
      setLabStepIndex((i) => i + 1);
      setStepSolved(false);
    }
  };

  const handleResetLab = () => {
    setLabStepIndex(0);
    setLabHistory([]);
    setStepSolved(false);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {activeTrack.code} · Study Studio
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Guided Lessons &amp; Interactive CLI Labs
          </h1>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start sm:self-auto"
          role="tablist"
          aria-label="Study Studio mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'lessons'}
            onClick={() => setStudioTab('lessons')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              studioTab === 'lessons'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Lessons ({activeTrack.lessons.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'labs'}
            onClick={() => setStudioTab('labs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              studioTab === 'labs'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Hands-on CLI Labs ({activeTrack.labs.length})</span>
          </button>
        </div>
      </header>

      {studioTab === 'lessons' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Lesson Outline Sidebar */}
          <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span>Blueprint Curriculum</span>
                <span className="font-mono tabular-nums">{visibleLessons.length}</span>
              </div>
              {activeTrack.domains.length > 1 && (
                <select
                  aria-label="Filter lessons by blueprint domain"
                  value={domainFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDomainFilter(next);
                    const match =
                      next === 'all'
                        ? sortedLessons[0]
                        : sortedLessons.find((l) => l.domainId === next);
                    if (match) setSelectedLessonId(match.id);
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                >
                  <option value="all">All Domains ({sortedLessons.length})</option>
                  {activeTrack.domains.map((d) => {
                    const cnt = sortedLessons.filter((l) => l.domainId === d.id).length;
                    return (
                      <option key={d.id} value={d.id}>
                        {d.code}. {d.name} ({cnt})
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[640px] overflow-y-auto">
              {visibleLessons.map((lesson) => {
                const domain = activeTrack.domains.find((d) => d.id === lesson.domainId);
                const selected = lesson.id === currentLesson?.id;
                const completed = userState.completedLessonIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setSelectedLessonId(lesson.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 ${
                      selected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        completed
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {domain?.code} · Lesson {lesson.code} · {lesson.estMinutes} min
                      </div>
                      <div
                        className={`text-sm font-medium leading-snug ${
                          selected
                            ? 'text-blue-800 dark:text-blue-300'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {lesson.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Lesson Editorial Stage */}
          {currentLesson ? (
            <article className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-7">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Lesson {currentLesson.code} · {currentLesson.estMinutes} min read
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 text-balance">
                    {currentLesson.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {currentLesson.overview}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleLessonComplete(currentLesson.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    userState.completedLessonIds.includes(currentLesson.id)
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {userState.completedLessonIds.includes(currentLesson.id)
                      ? 'Completed'
                      : 'Mark Lesson Complete'}
                  </span>
                </button>
              </div>

              {/* Optional Video Walkthrough Link */}
              {currentLesson.video && (
                <a
                  href={currentLesson.video.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-4 py-3 hover:border-blue-400 dark:hover:border-blue-600 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayCircle className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Companion Video Walkthrough
                      </div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-700 dark:group-hover:text-blue-400">
                        {currentLesson.video.title}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                </a>
              )}

              {/* Architecture Pipeline Flow */}
              {currentLesson.archFlow && currentLesson.archFlow.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 space-y-2.5">
                  <div className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                    Architecture Flow
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentLesson.archFlow.map((step, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200">
                          {step}
                        </span>
                        {i < currentLesson.archFlow!.length - 1 && (
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive SVG Architecture Stage (when mapped) */}
              {currentLesson.diagramType && (
                <ConceptDiagram type={currentLesson.diagramType} />
              )}

              {/* Full Verified Markdown Lesson Body */}
              {currentLesson.markdownContent && (
                <MarkdownLessonBody markdown={currentLesson.markdownContent} />
              )}

              {/* Structured Sections (for embedded tracks or additional sections) */}
              {currentLesson.sections.length > 0 && (
                <div className="space-y-6">
                  {currentLesson.sections.map((section) => (
                    <div key={section.heading} className="space-y-2.5">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {section.heading}
                      </h3>
                      <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
                        {section.body}
                      </p>
                      {section.keyPoints && (
                        <ul className="space-y-1.5 pl-4 list-disc text-sm text-slate-700 dark:text-slate-300">
                          {section.keyPoints.map((pt) => (
                            <li key={pt} className="leading-relaxed">
                              {pt}
                            </li>
                          ))}
                        </ul>
                      )}
                      {section.commandSnippet && (
                        <pre className="mt-2 p-3.5 rounded-lg bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                          <code>$ {section.commandSnippet}</code>
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Hands-on Lesson Verification Tasks */}
              {currentLesson.tasks && currentLesson.tasks.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-5 space-y-3">
                  <h3 className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                    Hands-On Verification Checklist ({currentLesson.tasks.length} steps)
                  </h3>
                  <ol className="space-y-2 list-decimal pl-5 text-sm text-slate-700 dark:text-slate-300">
                    {currentLesson.tasks.map((task, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {task}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Exam Trap Note */}
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-4 flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                    High-Frequency Exam Trap
                  </div>
                  <p className="text-sm text-amber-950/90 dark:text-amber-100/90 leading-relaxed">
                    {currentLesson.examTrap}
                  </p>
                </div>
              </div>

              {/* Personal Study Notes */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="lesson-note-textarea"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Personal Study Notes (saved locally)
                  </label>
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{noteSavedFlash ? 'Saved' : 'Save Note'}</span>
                  </button>
                </div>
                <textarea
                  id="lesson-note-textarea"
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Write down mnemonics, CLI flags, or edge cases you want to remember..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                />
              </div>

              {/* Lesson Footer Actions */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <a
                  href={currentLesson.docUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                >
                  <span>Official Docs: {currentLesson.docLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => onPracticeDomain(currentLesson.domainId)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Drill Questions in This Domain →
                </button>
              </div>
            </article>
          ) : (
            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No lessons match the selected domain filter.
              </p>
              <button
                type="button"
                onClick={() => setDomainFilter('all')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Show all {sortedLessons.length} lessons
              </button>
            </div>
          )}
        </div>
      ) : activeTrack.labs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <Terminal className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No CLI Labs Authored for {activeTrack.code} Yet
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            This track focuses on its {activeTrack.lessons.length} blueprint lessons and{' '}
            {activeTrack.questions.length.toLocaleString()} verified exam scenarios.
          </p>
          <button
            type="button"
            onClick={() => onPracticeDomain(activeTrack.domains[0]?.id ?? '')}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            Open Domain Practice Drill →
          </button>
        </div>
      ) : (
        /* Interactive CLI Sandbox Labs */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
              CLI Troubleshooting Scenarios ({activeTrack.labs.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[640px] overflow-y-auto">
              {activeTrack.labs.map((lab) => {
                const selected = lab.id === currentLab?.id;
                const done = userState.completedLabIds.includes(lab.id);
                return (
                  <button
                    key={lab.id}
                    type="button"
                    onClick={() => setSelectedLabId(lab.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 ${
                      selected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        done
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {lab.title}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {lab.estMinutes} min · {lab.steps.length} step
                        {lab.steps.length === 1 ? '' : 's'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {currentLab && (
            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {currentLab.environment}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                    {currentLab.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {currentLab.incidentBrief}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetLab}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Lab</span>
                </button>
              </div>

              {currentLab.archFlow && currentLab.archFlow.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 space-y-2">
                  <div className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                    Lab Topology
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentLab.archFlow.map((node, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200">
                          {node}
                        </span>
                        {i < currentLab.archFlow!.length - 1 && (
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Lab Step */}
              {currentLab.steps[labStepIndex] && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{currentLab.steps[labStepIndex].title}</span>
                    <span>
                      Step {labStepIndex + 1} of {currentLab.steps.length}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {currentLab.steps[labStepIndex].objective}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Hint: {currentLab.steps[labStepIndex].hint}
                  </p>

                  <div className="space-y-2.5">
                    {currentLab.steps[labStepIndex].options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleRunLabOption(opt.id)}
                        className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 dark:hover:border-blue-500 px-4 py-3 font-mono text-xs text-slate-800 dark:text-slate-200 transition-colors"
                      >
                        <span className="text-blue-600 dark:text-blue-400 mr-2">$</span>
                        {opt.command}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Terminal Output Log */}
              <div className="rounded-lg bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-3 min-h-[140px]">
                <div className="text-slate-400 border-b border-slate-800 pb-2">
                  Sandbox Output — {currentLab.environment}
                </div>
                {labHistory.length === 0 ? (
                  <p className="text-slate-500">
                    Select a command above to execute it against the simulated cloud environment.
                  </p>
                ) : (
                  labHistory.map((entry, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="text-blue-400">$ {entry.command}</div>
                      <pre className="whitespace-pre-wrap text-slate-200 leading-relaxed">
                        {entry.output}
                      </pre>
                      <div
                        className={`text-xs font-sans font-medium ${
                          entry.isCorrect ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {entry.isCorrect ? '✓ Verified: ' : '✕ Check failed: '}
                        {entry.feedback}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {stepSolved && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  {labStepIndex + 1 < currentLab.steps.length ? (
                    <>
                      <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        Step verified. Proceed to the next remediation step.
                      </span>
                      <button
                        type="button"
                        onClick={handleNextLabStep}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                      >
                        Next Lab Step →
                      </button>
                    </>
                  ) : (
                    <div className="w-full rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>Lab Complete: {currentLab.expectedOutcome}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Copyable Full Reference CLI Script */}
              {currentLab.scriptCode && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Full Reference CLI Playbook
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      {scriptCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Script</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto max-h-80 leading-relaxed">
                    <code>{currentLab.scriptCode}</code>
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
