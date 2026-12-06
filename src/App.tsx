import { useEffect, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { CatalogView } from './components/CatalogView';
import { DashboardView } from './components/DashboardView';
import { FlashcardsView } from './components/FlashcardsView';
import { MockExamView } from './components/MockExamView';
import { PracticeAndJournalView } from './components/PracticeAndJournalView';
import { StudyStudioView } from './components/StudyStudioView';
import { createInitialUserState, getExamById } from './data/catalog';
import {
  createInitialCardState,
  recordMissedQuestion,
  recordRetrievalSuccess,
  scheduleSm2Review,
} from './engine/srs';
import type {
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
  | 'mock';

const STORAGE_KEY = 'certforge_studio_state_v1';

function loadUserState(): UserState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialUserState();
    const parsed = JSON.parse(raw) as Partial<UserState>;
    const defaults = createInitialUserState();
    return {
      ...defaults,
      ...parsed,
      examTargetDates: {
        ...defaults.examTargetDates,
        ...(parsed.examTargetDates ?? {}),
      },
      flashcardStates: {
        ...defaults.flashcardStates,
        ...(parsed.flashcardStates ?? {}),
      },
    };
  } catch {
    return createInitialUserState();
  }
}

const NAV_ITEMS: Array<{ id: Exclude<ActiveRoute, 'mock'>; label: string }> = [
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

  // Contextual navigation payloads
  const [studyTab, setStudyTab] = useState<'lessons' | 'labs'>('lessons');
  const [studyDomainId, setStudyDomainId] = useState<string | undefined>(undefined);
  const [studyLabId, setStudyLabId] = useState<string | undefined>(undefined);
  const [practiceMode, setPracticeMode] = useState<'drill' | 'retrieval'>('drill');
  const [practiceDomainId, setPracticeDomainId] = useState<string | undefined>(
    undefined
  );
  const [inspectAttempt, setInspectAttempt] = useState<MockAttempt | null>(null);

  const activeTrack = getExamById(userState.activeExamId);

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
    setPracticeDomainId(undefined);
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
    const fresh = createInitialUserState();
    setUserState(fresh);
    navigateTo('dashboard');
  };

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
              const active = route === item.id;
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
        {route === 'dashboard' && (
          <DashboardView
            activeTrack={activeTrack}
            userState={userState}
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
            activeExamId={userState.activeExamId}
            userState={userState}
            onSelectTrack={handleSelectTrack}
            onStartTrackMock={handleStartTrackMock}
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

      {/* Quiet Editorial Footer with Theme Toggle & Local Data Reset */}
      <footer className="no-print border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="space-y-0.5">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              CertForge — Original syllabus-authored certification preparation
            </p>
            <p>
              Never exam dumps. Readiness verdicts measure blueprint mock performance honestly against vendor pass-mark policies.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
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
