import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlueprintMockQuestions,
  computeExamCadence,
  computeReadinessVerdict,
  formatVendorScore,
  isQuestionCorrect,
} from './readiness';
import type { ExamTrack, Question } from '../types';

const mockTrack: ExamTrack = {
  id: 'az-104',
  code: 'AZ-104',
  title: 'Azure Administrator Associate',
  shortTitle: 'Azure Admin',
  vendor: 'Microsoft',
  level: 'Associate',
  retakeFeeUsd: 165,
  officialQuestionCount: 55,
  officialDurationMinutes: 100,
  blueprintDate: 'April 2026',
  passMark: {
    kind: 'scaled_1000',
    publishedValue: 700,
    referencePct: 70,
    label: '700 / 1000 (scaled)',
    explanation: 'Microsoft reports a scaled score out of 1000.',
  },
  summary: 'Test track',
  domains: [
    { id: 'd1', code: 'D1', name: 'Identities', weightPct: 25, summary: '' },
    { id: 'd2', code: 'D2', name: 'Storage', weightPct: 25, summary: '' },
    { id: 'd3', code: 'D3', name: 'Compute', weightPct: 25, summary: '' },
    { id: 'd4', code: 'D4', name: 'Networking', weightPct: 25, summary: '' },
  ],
  lessons: [],
  flashcards: [],
  labs: [],
  questions: [
    {
      id: 'q1',
      examId: 'az-104',
      domainId: 'd1',
      prompt: 'Single select',
      options: ['A', 'B', 'C', 'D'],
      correctIndices: [1],
      difficulty: 1,
      explanation: '',
      optionReasons: ['', '', '', ''],
      examTrap: '',
      docLabel: '',
      docUrl: '',
    },
    {
      id: 'q2',
      examId: 'az-104',
      domainId: 'd2',
      prompt: 'Multi select',
      options: ['A', 'B', 'C', 'D'],
      correctIndices: [0, 2],
      multiSelect: true,
      difficulty: 2,
      explanation: '',
      optionReasons: ['', '', '', ''],
      examTrap: '',
      docLabel: '',
      docUrl: '',
    },
    {
      id: 'q3',
      examId: 'az-104',
      domainId: 'd3',
      prompt: 'Compute Q',
      options: ['A', 'B', 'C', 'D'],
      correctIndices: [3],
      difficulty: 1,
      explanation: '',
      optionReasons: ['', '', '', ''],
      examTrap: '',
      docLabel: '',
      docUrl: '',
    },
    {
      id: 'q4',
      examId: 'az-104',
      domainId: 'd4',
      prompt: 'Network Q',
      options: ['A', 'B', 'C', 'D'],
      correctIndices: [0],
      difficulty: 2,
      explanation: '',
      optionReasons: ['', '', '', ''],
      examTrap: '',
      docLabel: '',
      docUrl: '',
    },
  ],
};

test('isQuestionCorrect enforces strict all-or-nothing grading for multi-select', () => {
  const multi: Question = mockTrack.questions[1];
  assert.equal(isQuestionCorrect(multi, [2, 0]), true);
  assert.equal(isQuestionCorrect(multi, [0]), false);
  assert.equal(isQuestionCorrect(multi, [0, 1, 2]), false);
  assert.equal(isQuestionCorrect(multi, []), false);
});

test('formatVendorScore respects scaled_1000, scaled_900, percent, and unpublished', () => {
  assert.equal(
    formatVendorScore(100, {
      kind: 'scaled_1000',
      publishedValue: 700,
      referencePct: 70,
      label: '',
      explanation: '',
    }),
    '1000 / 1000'
  );
  assert.equal(
    formatVendorScore(75, {
      kind: 'scaled_900',
      publishedValue: 750,
      referencePct: 70,
      label: '',
      explanation: '',
    }),
    '700 / 900'
  );
  assert.equal(
    formatVendorScore(72, {
      kind: 'percent',
      publishedValue: 66,
      referencePct: 66,
      label: '',
      explanation: '',
    }),
    '72%'
  );
  assert.equal(
    formatVendorScore(80, {
      kind: 'unpublished',
      publishedValue: null,
      referencePct: 70,
      label: '',
      explanation: '',
    }),
    '80% (est.)'
  );
});

test('computeReadinessVerdict issues Ready with certificate when all domains clear safety margin', () => {
  const verdict = computeReadinessVerdict(
    mockTrack,
    mockTrack.questions,
    { q1: [1], q2: [0, 2], q3: [3], q4: [0] },
    '2026-12-05T10:00:00.000Z'
  );
  assert.equal(verdict.tier, 'ready');
  assert.equal(verdict.weightedPct, 100);
  assert.ok(verdict.certificateId?.startsWith('CF-AZ104-'));
});

test('computeReadinessVerdict flags Close when weighted score is near pass mark and identifies weakest domain', () => {
  const verdict = computeReadinessVerdict(
    mockTrack,
    mockTrack.questions,
    { q1: [1], q2: [0, 2], q3: [3], q4: [2] },
    '2026-12-05T10:00:00.000Z'
  );
  // 75% weighted, but d4 is 0% (critical collapse < 50%), so tier is downgraded to close!
  assert.equal(verdict.tier, 'close');
  assert.equal(verdict.weakestDomain?.domainId, 'd4');
  assert.equal(verdict.certificateId, null);
  assert.match(verdict.nextAction, /domain safety floor/i);
});

test('buildBlueprintMockQuestions covers all domains deterministically', () => {
  const drawn = buildBlueprintMockQuestions(mockTrack, 4, 42);
  assert.equal(drawn.length, 4);
  const domains = new Set(drawn.map((q) => q.domainId));
  assert.equal(domains.size, 4);
});

test('computeExamCadence computes days and recommended mocks', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const cadence = computeExamCadence('2026-12-15', now);
  assert.ok(cadence);
  assert.equal(cadence.daysRemaining, 15);
  assert.equal(cadence.recommendedMocks, 3);
});
