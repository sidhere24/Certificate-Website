import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlueprintMockQuestions,
  computeDomainPacing,
  computeReadinessVerdict,
} from './readiness.ts';
import { generateAdaptiveStudyPlan } from './studyPlan.ts';
import { EXAM_CATALOG } from '../data/catalog.ts';

test('buildBlueprintMockQuestions prioritizes unseen questions over previously seen questions', () => {
  const track = EXAM_CATALOG[0]; // az-104 (10 embedded Qs)
  const seenIds = track.questions.slice(0, 6).map((q) => q.id);
  const drawn = buildBlueprintMockQuestions(track, 4, 7, {
    seenQuestionIds: seenIds,
  });
  assert.equal(drawn.length, 4);
  const unseenCount = drawn.filter((q) => !seenIds.includes(q.id)).length;
  // Unseen items should dominate when available across domains
  assert.ok(unseenCount >= 2, `Expected >=2 unseen questions, got ${unseenCount}`);
});

test('computeDomainPacing flags time-sink domains exceeding 1.25x target exam pace', () => {
  const track = EXAM_CATALOG[0];
  const qs = track.questions.slice(0, 4);
  const times: Record<string, number> = {
    [qs[0].id]: 240, // huge time sink
    [qs[1].id]: 40,
    [qs[2].id]: 45,
    [qs[3].id]: 50,
  };
  const pacing = computeDomainPacing(track, qs, times);
  assert.ok(pacing.domains.length >= 1);
  assert.equal(pacing.slowestQuestion?.question.id, qs[0].id);
  assert.equal(pacing.slowestQuestion?.seconds, 240);
  const sink = pacing.domains.find((d) => d.domainId === qs[0].domainId);
  assert.equal(sink?.isTimeSink, true);
});

test('generateAdaptiveStudyPlan creates a 7-day plan prioritizing weakest domain and due mistakes on Day 0', () => {
  const track = EXAM_CATALOG[0];
  // Miss D5 questions so D5 is weakest
  const answers: Record<string, number[]> = {};
  for (const q of track.questions) {
    answers[q.id] = q.domainId === track.domains[4].id ? [99] : [...q.correctIndices];
  }
  const verdict = computeReadinessVerdict(
    track,
    track.questions,
    answers,
    '2026-12-05T12:00:00Z'
  );

  const plan = generateAdaptiveStudyPlan({
    track,
    latestVerdict: verdict,
    completedLessonIds: [],
    completedLabIds: [],
    dueMistakesCount: 3,
    dueFlashcardsCount: 6,
    dailyGoalMinutes: 45,
    nowMs: Date.parse('2026-12-05T12:00:00Z'),
  });

  assert.equal(plan.length, 7);
  assert.equal(plan[0].dateLabel, 'Today');
  assert.ok(plan[0].tasks.some((t) => t.kind === 'retrieval'));
  assert.ok(plan[4].tasks.some((t) => t.kind === 'mock'));
  assert.ok(plan[6].tasks.some((t) => t.kind === 'mock'));
});
