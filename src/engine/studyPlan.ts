import type {
  ExamTrack,
  ReadinessVerdict,
  StudyPlanDay,
  StudyPlanTask,
} from '../types';

export interface StudyPlanInput {
  track: ExamTrack;
  latestVerdict: ReadinessVerdict | null;
  completedLessonIds: string[];
  completedLabIds: string[];
  dueMistakesCount: number;
  dueFlashcardsCount: number;
  dailyGoalMinutes: number;
  nowMs?: number;
}

/**
 * Generates a concrete 7-day adaptive study schedule anchored to the user's weakest
 * blueprint domains, uncompleted lessons/labs, active retrieval queue, and timed mock cadence.
 */
export function generateAdaptiveStudyPlan(input: StudyPlanInput): StudyPlanDay[] {
  const {
    track,
    latestVerdict,
    completedLessonIds,
    completedLabIds,
    dueMistakesCount,
    dueFlashcardsCount,
    dailyGoalMinutes,
    nowMs = Date.now(),
  } = input;

  const completedLessons = new Set(completedLessonIds);
  const completedLabs = new Set(completedLabIds);

  // Order domains by highest weighted deficit first, falling back to highest blueprint weight
  const orderedDomains = [...track.domains].sort((a, b) => {
    const ba = latestVerdict?.domainBreakdown.find((d) => d.domainId === a.id);
    const bb = latestVerdict?.domainBreakdown.find((d) => d.domainId === b.id);
    const defA = ba ? ba.weightedDeficit : 0;
    const defB = bb ? bb.weightedDeficit : 0;
    if (defB !== defA) return defB - defA;
    return b.weightPct - a.weightPct;
  });

  const remainingLessons = track.lessons
    .filter((l) => !completedLessons.has(l.id))
    .sort((a, b) => {
      const idxA = orderedDomains.findIndex((d) => d.id === a.domainId);
      const idxB = orderedDomains.findIndex((d) => d.id === b.domainId);
      if (idxA !== idxB) return idxA - idxB;
      return a.code.localeCompare(b.code, undefined, { numeric: true });
    });

  const remainingLabs = track.labs.filter((lab) => !completedLabs.has(lab.id));

  let lessonCursor = 0;
  let labCursor = 0;
  const days: StudyPlanDay[] = [];

  for (let offset = 0; offset < 7; offset++) {
    const date = new Date(nowMs + offset * 86_400_000);
    const dateLabel =
      offset === 0
        ? 'Today'
        : offset === 1
        ? 'Tomorrow'
        : date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    const focusDomain =
      orderedDomains[offset % Math.max(1, orderedDomains.length)] ?? track.domains[0];
    const tasks: StudyPlanTask[] = [];
    let minutes = 0;

    // Day 0: clear active retrieval mistakes first
    if (offset === 0 && dueMistakesCount > 0) {
      tasks.push({
        id: `plan-d${offset}-retrieval`,
        kind: 'retrieval',
        title: `Clear ${Math.min(dueMistakesCount, 5)} due mistake${dueMistakesCount === 1 ? '' : 's'}`,
        detail: 'Run retrieval checks & tag root misconceptions in Mistake Journal.',
        estMinutes: 10,
      });
      minutes += 10;
    }

    // Day 4 & Day 6: Timed Blueprint Mock checkpoints
    if (offset === 4 || offset === 6) {
      const isFull = offset === 6;
      const est = isFull ? Math.min(dailyGoalMinutes, 45) : 20;
      tasks.push({
        id: `plan-d${offset}-mock`,
        kind: 'mock',
        title: isFull
          ? `Half-Contract Timed Mock (${track.code})`
          : `Adaptive Blueprint Sprint Mock`,
        detail: isFull
          ? 'Verify domain safety floor and check per-domain time sinks.'
          : 'Unseen scenario draw weighted toward your weakest domains.',
        estMinutes: est,
      });
      minutes += est;
    } else {
      // Assign next high-priority uncompleted lesson
      const nextLesson = remainingLessons[lessonCursor];
      if (nextLesson) {
        lessonCursor += 1;
        const lessonMin = Math.min(20, Math.max(10, nextLesson.estMinutes));
        tasks.push({
          id: `plan-d${offset}-lesson`,
          kind: 'lesson',
          title: `Lesson ${nextLesson.code}: ${nextLesson.title}`,
          detail: `Prioritized from ${
            track.domains.find((d) => d.id === nextLesson.domainId)?.name ?? 'blueprint'
          }.`,
          estMinutes: lessonMin,
          domainId: nextLesson.domainId,
        });
        minutes += lessonMin;
      }

      // Pair with a CLI lab on odd days if labs exist, otherwise focused domain drill
      if (offset % 2 === 1 && remainingLabs[labCursor]) {
        const nextLab = remainingLabs[labCursor];
        labCursor += 1;
        tasks.push({
          id: `plan-d${offset}-lab`,
          kind: 'lab',
          title: nextLab.title,
          detail: `${nextLab.steps.length}-step interactive CLI remediation.`,
          estMinutes: nextLab.estMinutes,
          domainId: nextLab.domainId,
          labId: nextLab.id,
        });
        minutes += nextLab.estMinutes;
      } else if (focusDomain) {
        tasks.push({
          id: `plan-d${offset}-drill`,
          kind: 'drill',
          title: `Drill 10 scenarios: ${focusDomain.name}`,
          detail: `${focusDomain.weightPct}% exam weight · Focus on eliminating distractors.`,
          estMinutes: 15,
          domainId: focusDomain.id,
        });
        minutes += 15;
      }
    }

    // Light SM-2 flashcard retention pass every other day (or Day 0 when cards are due)
    if ((offset === 0 && dueFlashcardsCount > 0) || offset % 2 === 0) {
      tasks.push({
        id: `plan-d${offset}-cards`,
        kind: 'flashcards',
        title: `SM-2 Flashcard Retention (${Math.min(Math.max(dueFlashcardsCount, 8), 15)} cards)`,
        detail: 'Lock in high-frequency exam traps and service limits.',
        estMinutes: 8,
      });
      minutes += 8;
    }

    const focusLabel =
      offset === 4 || offset === 6
        ? 'Timed Readiness Checkpoint'
        : focusDomain
        ? `${focusDomain.code} · ${focusDomain.name}`
        : 'Core Review';

    days.push({
      dayOffset: offset,
      dateLabel,
      focusLabel,
      totalMinutes: Math.max(15, minutes),
      tasks,
    });
  }

  return days;
}
