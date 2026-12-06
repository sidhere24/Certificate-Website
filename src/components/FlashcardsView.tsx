import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCw } from 'lucide-react';
import {
  createInitialCardState,
  isCardDue,
  previewSm2Intervals,
} from '../engine/srs';
import type { ExamTrack, Sm2Rating, UserState } from '../types';

interface FlashcardsViewProps {
  activeTrack: ExamTrack;
  userState: UserState;
  onRateCard: (cardId: string, rating: Sm2Rating) => void;
}

export function FlashcardsView({
  activeTrack,
  userState,
  onRateCard,
}: FlashcardsViewProps) {
  const [filterMode, setFilterMode] = useState<'due' | 'all'>('due');
  const [flipped, setFlipped] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);

  const deck = useMemo(() => {
    if (filterMode === 'all') return activeTrack.flashcards;
    return activeTrack.flashcards.filter((card) =>
      isCardDue(userState.flashcardStates[card.id])
    );
  }, [activeTrack.flashcards, filterMode, userState.flashcardStates]);

  useEffect(() => {
    setCardIndex(0);
    setFlipped(false);
  }, [activeTrack.id, filterMode]);

  const currentCard = deck[cardIndex] ?? deck[0];
  const currentState = currentCard
    ? userState.flashcardStates[currentCard.id] ??
      createInitialCardState(currentCard.id, new Date().toISOString())
    : null;

  const intervals = currentState ? previewSm2Intervals(currentState) : null;

  const handleRate = (rating: Sm2Rating) => {
    if (!currentCard) return;
    onRateCard(currentCard.id, rating);
    setFlipped(false);
    if (filterMode === 'all') {
      setCardIndex((prev) => (prev + 1) % Math.max(1, deck.length));
    } else {
      setCardIndex(0);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space' && currentCard) {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentCard]);

  const dueCount = activeTrack.flashcards.filter((c) =>
    isCardDue(userState.flashcardStates[c.id])
  ).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {activeTrack.code} · SuperMemo-2 Spaced Repetition
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Active Recall Flashcards
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilterMode('due')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'due'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Due Now ({dueCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Cards ({activeTrack.flashcards.length})
          </button>
        </div>
      </header>

      {!currentCard ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            All {activeTrack.code} flashcards reviewed for today
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            SM-2 has scheduled every card at its optimal forgetting-curve interval. Switch to All Cards if you want an extra cram pass.
          </p>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            Practice All {activeTrack.flashcards.length} Cards
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              Card {Math.min(cardIndex + 1, deck.length)} of {deck.length} ·{' '}
              {activeTrack.domains.find((d) => d.id === currentCard.domainId)?.name}
            </span>
            <span>
              Ease {currentState?.easeFactor.toFixed(2)} · Reps {currentState?.repetitions}
            </span>
          </div>

          {/* Interactive Flashcard Surface */}
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? 'Show card prompt' : 'Reveal card answer'}
            className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 min-h-[260px] flex flex-col justify-between gap-6 hover:border-blue-400 dark:hover:border-blue-600 transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>{flipped ? 'ANSWER & EXAM NUANCE' : 'RECALL PROMPT'}</span>
              <span className="inline-flex items-center gap-1">
                <RotateCw className="w-3.5 h-3.5" />
                <span>Click or Space to flip</span>
              </span>
            </div>

            {!flipped ? (
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 leading-snug text-balance">
                {currentCard.front}
              </p>
            ) : (
              <div className="space-y-4">
                <p className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-50 leading-relaxed">
                  {currentCard.back}
                </p>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-amber-800 dark:text-amber-400">
                    Nuance:{' '}
                  </span>
                  {currentCard.nuance}
                </div>
              </div>
            )}

            <div className="text-xs text-slate-500 dark:text-slate-400">
              {flipped
                ? 'Rate honestly below so SM-2 schedules the optimal next review.'
                : 'Recall the exact rule in your head before flipping.'}
            </div>
          </button>

          {/* SM-2 Rating Controls */}
          {flipped && intervals && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  {
                    rating: 'again' as Sm2Rating,
                    label: 'Again',
                    cls: 'border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-800 dark:text-rose-300',
                  },
                  {
                    rating: 'hard' as Sm2Rating,
                    label: 'Hard',
                    cls: 'border-amber-200 dark:border-amber-900 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-800 dark:text-amber-300',
                  },
                  {
                    rating: 'good' as Sm2Rating,
                    label: 'Good',
                    cls: 'border-blue-200 dark:border-blue-900 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-800 dark:text-blue-300',
                  },
                  {
                    rating: 'easy' as Sm2Rating,
                    label: 'Easy',
                    cls: 'border-emerald-200 dark:border-emerald-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.rating}
                  type="button"
                  onClick={() => handleRate(item.rating)}
                  className={`rounded-lg border bg-white dark:bg-slate-900 py-3 px-4 text-center transition-colors ${item.cls}`}
                >
                  <div className="text-sm font-semibold">{item.label}</div>
                  <div className="text-xs font-mono opacity-80 tabular-nums mt-0.5">
                    Next: {intervals[item.rating]}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
