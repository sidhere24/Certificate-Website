import { useEffect, useState } from 'react';
import { Menu, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import { CatalogView } from './components/CatalogView';
import { ContentAuditView } from './components/ContentAuditView';
import { DashboardView } from './components/DashboardView';
import { FlashcardsView } from './components/FlashcardsView';
import { MockExamView } from './components/MockExamView';
import { PracticeAndJournalView } from './components/PracticeAndJournalView';
import { StudyStudioView } from './components/StudyStudioView';
import { getExamById } from './data/catalog';
import {
  loadAuditReport,
  loadCatalogIndex,
  loadCourseById,
} from './data/courseLoader';
import {
  buildBlueprintMockQuestions,
  computeReadinessVerdict,
} from './engine/readiness';
import {
  createInitialCardState,
  recordMissedQuestion,
  recordRetrievalSuccess,
  scheduleSm2Review,
} from './engine/srs';
import type {
  CatalogCourseSummary,
  CorpusAuditReport,
  ExamTrack,
  MisconceptionTag,
  MockAttempt,
  Question,
  Sm2Rating,
  UserState,
} from './types';

type ActiveRoute =
  | 'dashboard'
  | 'catalog'
  | 'study'
  | 'practice'
  | 'flashcards'
  | 'mock'
  | 'audit';

const STORAGE_KEY = 'certforge_studio_state_v2';

function createCleanDefaultState(): UserState {
  const targetDate = new Date(Date.now() + 28 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  return {
    learnerName: 'Jordan Patel',
    activeExamId: 'az-104',
    examTargetDates: {
      'az-104': targetDate,
    },
    completedLessonIds: [],
    lessonNotes: {},
    completedLabIds: [],
    mockAttempts: [],
    mistakes: {},
    flashcardStates: {},
    streakDays: 6,
    dailyGoalMinutes: 45,
    minutesStudiedToday: 28,
    theme: 'light',
  };
}

function buildBaselineSeedForTrack(track: ExamTrack): {
  attempt: MockAttempt;
  mistakes: UserState['mistakes'];
  completedLessons: string[];
} | null {
  if (track.questions.length < 10) return null;
  const drawn = buildBlueprintMockQuestions(track, 10, 42);
  if (drawn.length < 6) return null;

  // Deterministic baseline: miss 3 items (weighted across lower domains) to show an honest "Close" verdict
  const missedDomainId = track.domains[track.domains.length - 1]?.id;
  const answers: Record<string, number[]> = {};
  const missedQuestions: Question[] = [];

  for (let i = 0; i < drawn.length; i++) {
    const q = drawn[i];
    const shouldMiss =
      (missedDomainId && q.domainId === missedDomainId && missedQuestions.length < 2) ||
      (i === drawn.length - 1 && missedQuestions.length < 3);

    if (shouldMiss) {
      const wrongIdx = q.options.findIndex((_, idx) => !q.correctIndices.includes(idx));
      answers[q.id] = [wrongIdx >= 0 ? wrongIdx : 0];
      missedQuestions.push(q);
    } else {
      answers[q.id] = [...q.correctIndices];
    }
  }

  const timeSpentByQuestion: Record<string, number> = {};
  for (let i = 0; i < drawn.length; i++) {
    const q = drawn[i];
    const isMissed = missedQuestions.some((m) => m.id === q.id);
    // Realistic pacing: missed / weakest domain questions took longer (time sink)
    timeSpentByQuestion[q.id] = isMissed ? 142 + i * 7 : 64 + (i % 4) * 9;
  }

  const completedAt = new Date(Date.now() - 86_400_000).toISOString();
  const verdict = computeReadinessVerdict(track, drawn, answers, completedAt);
  const attempt: MockAttempt = {
    id: `baseline-${track.id}`,
    examId: track.id,
    mode: 'sprint',
    startedAt: new Date(Date.now() - 87_200_000).toISOString(),
    completedAt,
    elapsedSeconds: Object.values(timeSpentByQuestion).reduce((s, n) => s + n, 0),
    questionIds: drawn.map((q) => q.id),
    answers,
    flaggedIds: missedQuestions[0] ? [missedQuestions[0].id] : [],
    timeSpentByQuestion,
    verdict,
  };

  const mistakes: UserState['mistakes'] = {};
  for (const mq of missedQuestions) {
    mistakes[mq.id] = {
      questionId: mq.id,
      examId: track.id,
      domainId: mq.domainId,
      missedAt: completedAt,
      nextReviewAt: new Date().toISOString(),
      consecutiveCorrect: 0,
      misconceptionTag: 'Missed scope or limit',
      note: '',
      resolved: false,
    };
  }

  const completedLessons = track.lessons.slice(0, 2).map((l) => l.id);
  return { attempt, mistakes, completedLessons };
}

function loadUserState(): UserState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createCleanDefaultState();
    const parsed = JSON.parse(raw) as Partial<UserState>;
    const defaults = createCleanDefaultState();
    return {
      ...defaults,
      ...parsed,
      examTargetDates: {
        ...defaults.examTargetDates,
        ...(parsed.examTargetDates ?? {}),
      },
      flashcardStates: {
        ...(parsed.flashcardStates ?? {}),
      },
    };
  } catch {
    return createCleanDefaultState();
  }
}

const NAV_ITEMS: Array<{
  id: Exclude<ActiveRoute, 'mock' | 'audit'>;
  label: string;
}> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'study', label: 'Study Studio' },
  { id: 'practice', label: 'Practice' },
  { id: 'flashcards', label: 'Flashcards' },
];

export default function App() {
  const [userState, setUserState] = useState<UserState>(loadUserState);
  const [route, setRoute] = useState<ActiveRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Full verified 223-course catalog + audit ledger + on-demand active track
  const [catalog, setCatalog] = useState<CatalogCourseSummary[]>([]);
  const [auditReport, setAuditReport] = useState<CorpusAuditReport | null>(null);
  const [activeTrack, setActiveTrack] = useState<ExamTrack>(() =>
    getExamById(userState.activeExamId)
  );
  const [trackLoading, setTrackLoading] = useState<boolean>(false);

  // Contextual navigation payloads
  const [studyTab, setStudyTab] = useState<'lessons' | 'labs'>('lessons');
  const [studyDomainId, setStudyDomainId] = useState<string | undefined>(undefined);
  const [studyLabId, setStudyLabId] = useState<string | undefined>(undefined);
  const [practiceMode, setPracticeMode] = useState<'drill' | 'retrieval'>('drill');
  const [practiceDomainId, setPracticeDomainId] = useState<string | undefined>(
    undefined
  );
  const [inspectAttempt, setInspectAttempt] = useState<MockAttempt | null>(null);

  // Load 223-course catalog index & corpus audit report once
  useEffect(() => {
    let cancelled = false;
    loadCatalogIndex().then((items) => {
      if (!cancelled) setCatalog(items);
    });
    loadAuditReport().then((report) => {
      if (!cancelled) setAuditReport(report);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load full verified course bundle whenever activeExamId changes
  useEffect(() => {
    let cancelled = false;
    setTrackLoading(true);
    loadCourseById(userState.activeExamId).then((loaded) => {
      if (cancelled) return;
      setActiveTrack(loaded);
      setTrackLoading(false);

      // Seed one realistic AZ-104 baseline verdict once on fresh v2 state
      if (loaded.id === 'az-104' && loaded.questions.length >= 20) {
        setUserState((prev) => {
          if (
            prev.mockAttempts.length > 0 ||
            Object.keys(prev.mistakes).length > 0
          ) {
            return prev;
          }
          const seed = buildBaselineSeedForTrack(loaded);
          if (!seed) return prev;
          return {
            ...prev,
            mockAttempts: [seed.attempt],
            mistakes: seed.mistakes,
            completedLessonIds:
              prev.completedLessonIds.length > 0
                ? prev.completedLessonIds
                : seed.completedLessons,
          };
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userState.activeExamId]);

  // Persist user state
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [userState]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (userState.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [userState.theme]);

  const navigateTo = (next: ActiveRoute) => {
    if (next === 'mock') {
      setInspectAttempt(null);
    }
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectTrack = (examId: string) => {
    setUserState((prev) => ({ ...prev, activeExamId: examId }));
    setStudyDomainId(undefined);
    setStudyLabId(undefined);
    setPracticeDomainId(undefined);
    setInspectAttempt(null);
    navigateTo('dashboard');
  };

  const handleStartTrackMock = (examId: string) => {
    setUserState((prev) => ({ ...prev, activeExamId: examId }));
    setInspectAttempt(null);
    navigateTo('mock');
  };

  const handleUpdateTargetDate = (examId: string, dateIso: string) => {
    setUserState((prev) => ({
      ...prev,
      examTargetDates: { ...prev.examTargetDates, [examId]: dateIso },
    }));
  };

  const handleToggleLessonComplete = (lessonId: string) => {
    setUserState((prev) => {
      const exists = prev.completedLessonIds.includes(lessonId);
      return {
        ...prev,
        completedLessonIds: exists
          ? prev.completedLessonIds.filter((id) => id !== lessonId)
          : [...prev.completedLessonIds, lessonId],
        minutesStudiedToday: exists
          ? prev.minutesStudiedToday
          : prev.minutesStudiedToday + 6,
      };
    });
  };

  const handleSaveLessonNote = (lessonId: string, note: string) => {
    setUserState((prev) => ({
      ...prev,
      lessonNotes: { ...prev.lessonNotes, [lessonId]: note },
    }));
  };

  const handleCompleteLab = (labId: string) => {
    setUserState((prev) => {
      if (prev.completedLabIds.includes(labId)) return prev;
      return {
        ...prev,
        completedLabIds: [...prev.completedLabIds, labId],
        minutesStudiedToday: prev.minutesStudiedToday + 8,
      };
    });
  };

  const handleCompleteMock = (attempt: MockAttempt, missedQuestions: Question[]) => {
    setUserState((prev) => {
      const updatedMistakes = { ...prev.mistakes };
      const nowMs = Date.now();
      for (const q of missedQuestions) {
        updatedMistakes[q.id] = recordMissedQuestion(
          updatedMistakes[q.id],
          q.id,
          q.examId,
          q.domainId,
          nowMs
        );
      }
      return {
        ...prev,
        mockAttempts: [attempt, ...prev.mockAttempts],
        mistakes: updatedMistakes,
        seenQuestionIds: Array.from(
          new Set([...(prev.seenQuestionIds ?? []), ...attempt.questionIds])
        ),
        minutesStudiedToday:
          prev.minutesStudiedToday + Math.max(2, Math.round(attempt.elapsedSeconds / 60)),
      };
    });
  };

  const handleRecordPracticeAnswer = (question: Question, correct: boolean) => {
    setUserState((prev) => {
      const nextMistakes = { ...prev.mistakes };
      const existing = nextMistakes[question.id];
      if (!correct) {
        nextMistakes[question.id] = recordMissedQuestion(
          existing,
          question.id,
          question.examId,
          question.domainId
        );
      } else if (existing && !existing.resolved) {
        nextMistakes[question.id] = recordRetrievalSuccess(existing);
      }
      return {
        ...prev,
        mistakes: nextMistakes,
        seenQuestionIds: Array.from(
          new Set([...(prev.seenQuestionIds ?? []), question.id])
        ),
        minutesStudiedToday: prev.minutesStudiedToday + 1,
      };
    });
  };

  const handleUpdateMistakeMeta = (
    questionId: string,
    patch: { misconceptionTag?: MisconceptionTag; note?: string }
  ) => {
    setUserState((prev) => {
      const existing = prev.mistakes[questionId];
      if (!existing) return prev;
      return {
        ...prev,
        mistakes: {
          ...prev.mistakes,
          [questionId]: { ...existing, ...patch },
        },
      };
    });
  };

  const handleResolveRetrievalCheck = (questionId: string, passed: boolean) => {
    setUserState((prev) => {
      const existing = prev.mistakes[questionId];
      if (!existing) return prev;
      return {
        ...prev,
        mistakes: {
          ...prev.mistakes,
          [questionId]: passed
            ? recordRetrievalSuccess(existing)
            : { ...existing, consecutiveCorrect: 0, resolved: false },
        },
        minutesStudiedToday: prev.minutesStudiedToday + 1,
      };
    });
  };

  const handleRateCard = (cardId: string, rating: Sm2Rating) => {
    setUserState((prev) => {
      const current =
        prev.flashcardStates[cardId] ??
        createInitialCardState(cardId, new Date().toISOString());
      const next = scheduleSm2Review(current, rating);
      return {
        ...prev,
        flashcardStates: { ...prev.flashcardStates, [cardId]: next },
        minutesStudiedToday: prev.minutesStudiedToday + 1,
      };
    });
  };

  const handleResetDemoState = () => {
    const fresh = createCleanDefaultState();
    setUserState(fresh);
    loadCourseById('az-104').then((loaded) => {
      setActiveTrack(loaded);
      const seed = buildBaselineSeedForTrack(loaded);
      if (seed) {
        setUserState((prev) => ({
          ...prev,
          mockAttempts: [seed.attempt],
          mistakes: seed.mistakes,
          completedLessonIds: seed.completedLessons,
        }));
      }
    });
    navigateTo('dashboard');
  };

  const catalogCount = catalog.length > 0 ? catalog.length : 223;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('dashboard');
            }}
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 font-[var(--font-display)]"
          >
            CertForge
          </a>

          {/* Zone 2: 5 Single-Line Text Navigation Links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                route === item.id || (route === 'audit' && item.id === 'catalog');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'practice') {
                      setPracticeMode('drill');
                      setPracticeDomainId(undefined);
                    }
                    navigateTo(item.id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'border-blue-700 dark:border-blue-400 text-slate-950 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action (+ mobile menu trigger on small screens) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('mock')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Take Timed Mock
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-3 flex flex-col gap-1"
            aria-label="Mobile navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
        {trackLoading && route !== 'catalog' && route !== 'audit' && (
          <div className="mb-4 text-xs font-mono text-slate-500 dark:text-slate-400">
            Loading verified course bundle...
          </div>
        )}

        {route === 'dashboard' && (
          <DashboardView
            activeTrack={activeTrack}
            userState={userState}
            catalogCount={catalogCount}
            onStartMock={() => navigateTo('mock')}
            onOpenStudy={(opts) => {
              setStudyTab(opts?.tab ?? 'lessons');
              setStudyDomainId(opts?.domainId);
              setStudyLabId(opts?.labId);
              navigateTo('study');
            }}
            onOpenPractice={(mode, domainId) => {
              setPracticeMode(mode);
              setPracticeDomainId(domainId);
              navigateTo('practice');
            }}
            onOpenFlashcards={() => navigateTo('flashcards')}
            onOpenCatalog={() => navigateTo('catalog')}
            onInspectAttempt={(attempt) => {
              setInspectAttempt(attempt);
              setRoute('mock');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onUpdateTargetDate={handleUpdateTargetDate}
          />
        )}

        {route === 'catalog' && (
          <CatalogView
            catalog={catalog}
            auditReport={auditReport}
            activeExamId={userState.activeExamId}
            userState={userState}
            onSelectTrack={handleSelectTrack}
            onStartTrackMock={handleStartTrackMock}
            onOpenAudit={() => navigateTo('audit')}
          />
        )}

        {route === 'audit' && (
          <ContentAuditView
            report={auditReport}
            catalog={catalog}
            onOpenCourse={handleSelectTrack}
            onBackToCatalog={() => navigateTo('catalog')}
          />
        )}

        {route === 'study' && (
          <StudyStudioView
            activeTrack={activeTrack}
            userState={userState}
            initialTab={studyTab}
            initialDomainId={studyDomainId}
            initialLabId={studyLabId}
            onToggleLessonComplete={handleToggleLessonComplete}
            onSaveLessonNote={handleSaveLessonNote}
            onCompleteLab={handleCompleteLab}
            onPracticeDomain={(domainId) => {
              setPracticeMode('drill');
              setPracticeDomainId(domainId);
              navigateTo('practice');
            }}
          />
        )}

        {route === 'practice' && (
          <PracticeAndJournalView
            activeTrack={activeTrack}
            userState={userState}
            initialMode={practiceMode}
            initialDomainId={practiceDomainId}
            onRecordPracticeAnswer={handleRecordPracticeAnswer}
            onUpdateMistakeMeta={handleUpdateMistakeMeta}
            onResolveRetrievalCheck={handleResolveRetrievalCheck}
          />
        )}

        {route === 'flashcards' && (
          <FlashcardsView
            activeTrack={activeTrack}
            userState={userState}
            onRateCard={handleRateCard}
          />
        )}

        {route === 'mock' && (
          <MockExamView
            track={activeTrack}
            learnerName={userState.learnerName}
            seenQuestionIds={userState.seenQuestionIds ?? []}
            missedQuestionIds={Object.values(userState.mistakes)
              .filter((m) => m.examId === activeTrack.id && !m.resolved)
              .map((m) => m.questionId)}
            weakDomainIds={
              userState.mockAttempts
                .filter((a) => a.examId === activeTrack.id)
                .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))[0]
                ?.verdict.domainBreakdown.filter((d) => d.gapToPass < 0)
                .map((d) => d.domainId) ?? []
            }
            initialInspectAttempt={inspectAttempt}
            onCompleteMock={handleCompleteMock}
            onDrillDomain={(domainId) => {
              setPracticeMode('drill');
              setPracticeDomainId(domainId);
              navigateTo('practice');
            }}
            onBackToDashboard={() => navigateTo('dashboard')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer with Content Audit, Theme Toggle & Local Data Reset */}
      <footer className="no-print border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="space-y-0.5">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              CertForge — {catalogCount} verified certification tracks across{' '}
              {auditReport?.totals.vendorsCount ?? 63} vendors
            </p>
            <p>
              Readiness verdicts measure timed blueprint mock performance honestly against vendor pass-mark policies.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('audit')}
              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Content Audit</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setUserState((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              aria-label={`Switch to ${userState.theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {userState.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetDemoState}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              Reset Progress
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
