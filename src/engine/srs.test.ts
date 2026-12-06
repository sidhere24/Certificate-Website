import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialCardState,
  isCardDue,
  previewSm2Intervals,
  recordMissedQuestion,
  recordRetrievalSuccess,
  scheduleSm2Review,
} from './srs';

test('SM-2 grows interval across successful Good ratings and resets on Again', () => {
  const t0 = Date.parse('2026-12-01T00:00:00Z');
  const init = createInitialCardState('c1', new Date(t0).toISOString());
  assert.equal(isCardDue(init, t0), true);

  const r1 = scheduleSm2Review(init, 'good', t0);
  assert.equal(r1.repetitions, 1);
  assert.equal(r1.intervalDays, 2);
  assert.equal(isCardDue(r1, t0 + 1000), false);

  const r2 = scheduleSm2Review(r1, 'good', t0);
  assert.equal(r2.repetitions, 2);
  assert.equal(r2.intervalDays, 6);

  const r3 = scheduleSm2Review(r2, 'good', t0);
  assert.equal(r3.repetitions, 3);
  assert.ok(r3.intervalDays >= 12);

  const failed = scheduleSm2Review(r3, 'again', t0);
  assert.equal(failed.repetitions, 0);
  assert.equal(failed.intervalDays, 1);
  assert.ok(failed.easeFactor >= 1.3);
});

test('previewSm2Intervals formats compact day labels', () => {
  const t0 = Date.parse('2026-12-01T00:00:00Z');
  const init = createInitialCardState('c1', new Date(t0).toISOString());
  const preview = previewSm2Intervals(init, t0);
  assert.equal(preview.again, '1d');
  assert.equal(preview.good, '2d');
  assert.equal(preview.easy, '4d');
});

test('retrieval queue requires two spaced successes to resolve a missed question', () => {
  const t0 = Date.parse('2026-12-01T00:00:00Z');
  const missed = recordMissedQuestion(undefined, 'q1', 'az-104', 'd1', t0);
  assert.equal(missed.resolved, false);
  assert.equal(missed.consecutiveCorrect, 0);

  const firstPass = recordRetrievalSuccess(missed, t0);
  assert.equal(firstPass.resolved, false);
  assert.equal(firstPass.consecutiveCorrect, 1);

  const secondPass = recordRetrievalSuccess(firstPass, t0);
  assert.equal(secondPass.resolved, true);
  assert.equal(secondPass.consecutiveCorrect, 2);
});
