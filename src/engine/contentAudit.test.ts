import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHonestPassMarkPolicy,
  isOverflowDepthModule,
  matchBestDomainId,
  normalizeDomainWeights,
  parseWeightFromText,
  verifyAndRepairQuestion,
} from './contentAudit';

test('verifyAndRepairQuestion reconstructs broken multi-select items from verified optionReasons', () => {
  const result = verifyAndRepairQuestion(
    {
      prompt: 'Which TWO statements about Lambda execution roles are true? (Select TWO.)',
      options: ['Role A', 'Role B', 'Role C', 'Role D'],
      correct: 0, // broken flattened single index from original repo
      explanation: '',
      optionReasons: [
        'Correct: Grants Lambda permissions to call AWS services.',
        'Wrong: Not an IAM user.',
        'Correct: Assumed by the AWS Lambda service on your behalf.',
        'Wrong: Does not control caller invocation.',
      ],
    },
    { id: 'q1', examId: 'aws-dva', domainId: 'd1' }
  );

  assert.ok(result.question);
  assert.deepEqual(result.question.correctIndices, [0, 2]);
  assert.equal(result.question.multiSelect, true);
  assert.equal(result.repairs.multiSelectRepaired, true);
  assert.equal(result.repairs.explanationBackfilled, true);
  assert.ok(result.question.explanation.includes('Grants Lambda permissions'));
});

test('verifyAndRepairQuestion repairs contradictory optionReasons prefixes', () => {
  const result = verifyAndRepairQuestion(
    {
      prompt: 'Which lock prevents deletion without blocking listKeys?',
      options: ['CanNotDelete', 'ReadOnly', 'SoftLock', 'RBAC'],
      correct: 0,
      explanation: 'CanNotDelete allows POST listKeys while blocking resource deletion.',
      optionReasons: [
        'Wrong: Stale prefix after shuffle.',
        'Correct: Stale prefix on distractor.',
        'Wrong: Not an Azure lock.',
        'Wrong: Not a lock.',
      ],
    },
    { id: 'q2', examId: 'az-104', domainId: 'd1' }
  );

  assert.ok(result.question);
  assert.equal(result.repairs.contradictoryReasonsRepaired, true);
  assert.match(result.question.optionReasons[0], /^Correct:/);
  assert.match(result.question.optionReasons[1], /^Wrong:/);
});

test('verifyAndRepairQuestion quarantines duplicate answer options', () => {
  const result = verifyAndRepairQuestion(
    {
      prompt: 'Broken duplicate question?',
      options: ['Same Option', 'same option', 'Other', 'Fourth'],
      correct: 0,
    },
    { id: 'q3', examId: 'test', domainId: 'd1' }
  );

  assert.equal(result.question, null);
  assert.equal(result.quarantineReason, 'duplicate_options');
});

test('parseWeightFromText and normalizeDomainWeights always sum cleanly to 100', () => {
  assert.equal(parseWeightFromText('Domain 1: Networking (20-25%)'), 23);
  assert.equal(parseWeightFromText('30%'), 30);

  const normalized = normalizeDomainWeights([
    { id: 'd1', code: 'D1', name: 'A', weightPct: 22, summary: '' },
    { id: 'd2', code: 'D2', name: 'B', weightPct: 22, summary: '' },
    { id: 'd3', code: 'D3', name: 'C', weightPct: 22, summary: '' },
  ]);
  const sum = normalized.reduce((s, d) => s + d.weightPct, 0);
  assert.equal(sum, 100);
});

test('isOverflowDepthModule and matchBestDomainId fold overflow questions into official domains', () => {
  assert.equal(isOverflowDepthModule('AZ-104 Depth (Part 2)'), true);
  assert.equal(isOverflowDepthModule('Domain 1: Identities (20-25%)'), false);

  const domainId = matchBestDomainId('Configure virtual network peering and UDR routes', [
    { id: 'd1', code: 'D1', name: 'Identities & Governance', weightPct: 50, summary: 'Entra RBAC' },
    { id: 'd2', code: 'D2', name: 'Virtual Networking', weightPct: 50, summary: 'VNet peering UDR' },
  ]);
  assert.equal(domainId, 'd2');
});

test('buildHonestPassMarkPolicy respects CompTIA 900-scale, Microsoft 1000-scale, and GCP unpublished', () => {
  const comptia = buildHonestPassMarkPolicy('CompTIA', { passMark: 750, scale: 900, items: 90 });
  assert.equal(comptia.kind, 'scaled_900');
  assert.equal(comptia.referencePct, 70);

  const gcp = buildHonestPassMarkPolicy('Google Cloud', { passMark: null, scale: null, items: 50 });
  assert.equal(gcp.kind, 'unpublished');
  assert.equal(gcp.referencePct, 70);

  const ms = buildHonestPassMarkPolicy('Microsoft', { passMark: 700, scale: 1000, items: 55 });
  assert.equal(ms.kind, 'scaled_1000');
  assert.equal(ms.referencePct, 70);
});
