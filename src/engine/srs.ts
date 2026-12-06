import type { CardReviewState, MistakeEntry, Sm2Rating } from '../types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function createInitialCardState(cardId: string, nowIso: string): CardReviewState {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    dueAt: nowIso,
  };
}

/**
 * Pure SuperMemo-2 (SM-2) interval scheduling algorithm.
 * Returns the next review state with ease factor clamped >= 1.3.
 */
export function scheduleSm2Review(
  current: CardReviewState,
  rating: Sm2Rating,
  nowMs: number = Date.now()
): CardReviewState {
  const qualityMap: Record<Sm2Rating, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[rating];

  let repetitions = current.repetitions;
  let intervalDays = current.intervalDays;
  let easeFactor = current.easeFactor;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = rating === 'easy' ? 4 : rating === 'hard' ? 1 : 2;
    } else if (repetitions === 1) {
      intervalDays = rating === 'easy' ? 8 : rating === 'hard' ? 4 : 6;
    } else {
      const multiplier =
        rating === 'easy' ? easeFactor * 1.3 : rating === 'hard' ? 1.2 : easeFactor;
      intervalDays = Math.max(1, Math.round(intervalDays * multiplier));
    }
    repetitions += 1;
  }

  easeFactor =
    easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  easeFactor = Number(Math.max(1.3, easeFactor).toFixed(2));

  const dueAt = new Date(nowMs + intervalDays * MS_PER_DAY).toISOString();

  return {
    cardId: current.cardId,
    repetitions,
    intervalDays,
    easeFactor,
    dueAt,
    lastReviewedAt: new Date(nowMs).toISOString(),
  };
}

export function previewSm2Intervals(
  current: CardReviewState,
  nowMs: number = Date.now()
): Record<Sm2Rating, string> {
  const ratings: Sm2Rating[] = ['again', 'hard', 'good', 'easy'];
  const result = {} as Record<Sm2Rating, string>;
  for (const r of ratings) {
    const next = scheduleSm2Review(current, r, nowMs);
    result[r] = next.intervalDays === 1 ? '1d' : `${next.intervalDays}d`;
  }
  return result;
}

export function isCardDue(state: CardReviewState | undefined, nowMs: number = Date.now()): boolean {
  if (!state) return true;
  return Date.parse(state.dueAt) <= nowMs;
}

/**
 * Testing Effect Retrieval Queue:
 * Missed questions enter a due queue and require 2 spaced correct retrievals
 * (or explicit manual mastery) to be marked resolved.
 */
export function recordMissedQuestion(
  existing: MistakeEntry | undefined,
  questionId: string,
  examId: string,
  domainId: string,
  nowMs: number = Date.now()
): MistakeEntry {
  const nowIso = new Date(nowMs).toISOString();
  return {
    questionId,
    examId,
    domainId,
    missedAt: nowIso,
    nextReviewAt: nowIso,
    consecutiveCorrect: 0,
    misconceptionTag: existing?.misconceptionTag,
    note: existing?.note ?? '',
    resolved: false,
  };
}

export function recordRetrievalSuccess(
  entry: MistakeEntry,
  nowMs: number = Date.now()
): MistakeEntry {
  const nextStreak = entry.consecutiveCorrect + 1;
  const resolved = nextStreak >= 2;
  const nextDays = nextStreak === 1 ? 2 : 7;
  return {
    ...entry,
    consecutiveCorrect: nextStreak,
    resolved,
    nextReviewAt: new Date(nowMs + nextDays * MS_PER_DAY).toISOString(),
  };
}
