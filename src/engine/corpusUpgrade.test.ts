import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePlaybookBlocks,
  resolveCanonicalDocCitation,
  synthesizeMissingFlashcards,
  upgradeLabToMultiStep,
} from './corpusUpgrade.ts';
import type { ExamTrack, LabScenario, Question } from '../types.ts';

test('parsePlaybookBlocks extracts numbered CLI workflow steps from shell playbooks', () => {
  const script = `
# Lab 1.1 - Entra ID
SUB="1234"
# 1. Create a member account
az ad user create --display-name "Priya" --user-principal-name "priya@contoso.com"
# 2. Create a security group
az ad group create --display-name "Finance" --mail-nickname "finance"
# 3. Verify group membership
az ad group member list --group "Finance" -o table
`;
  const blocks = parsePlaybookBlocks(script);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].comment, 'Create a member account');
  assert.ok(blocks[0].command.startsWith('az ad user create'));
  assert.equal(blocks[2].comment, 'Verify group membership');
});

test('upgradeLabToMultiStep converts single-step playbook lab into 3 interactive steps with 1 correct option each', () => {
  const singleStepLab: LabScenario = {
    id: 'az-104-lab-1',
    examId: 'az-104',
    domainId: 'az-104-d1',
    title: 'Lab 1.1',
    estMinutes: 10,
    environment: 'Azure CLI',
    incidentBrief: 'Brief',
    expectedOutcome: 'Done',
    scriptCode: `# 1. Inspect account\naz account show -o table\n# 2. Create management group\naz account management-group create --name mg-prod\n# 3. Verify hierarchy\naz account management-group show --name mg-prod --expand`,
    steps: [
      {
        id: 'old-step-1',
        title: 'Old',
        objective: 'Old',
        hint: 'Old',
        options: [{ id: 'a', command: 'az account show', output: 'ok', isCorrect: true, feedback: 'ok' }],
      },
    ],
  };

  const { lab, upgraded } = upgradeLabToMultiStep(singleStepLab);
  assert.equal(upgraded, true);
  assert.equal(lab.steps.length, 3);
  for (const step of lab.steps) {
    assert.equal(step.options.length, 3);
    assert.equal(step.options.filter((o) => o.isCorrect).length, 1);
  }
});

test('resolveCanonicalDocCitation upgrades generic search links to official vendor docs', () => {
  const q: Question = {
    id: 'q1',
    examId: 'aws-saa',
    domainId: 'd1',
    prompt: 'Which Amazon S3 storage class enforces Object Lock?',
    options: ['A', 'B'],
    correctIndices: [0],
    difficulty: 2,
    explanation: 'S3 Object Lock requires versioning.',
    optionReasons: ['Correct', 'Wrong'],
    examTrap: 'Trap',
    docLabel: 'AWS Search',
    docUrl: 'https://docs.aws.amazon.com/search?q=s3',
  };
  const res = resolveCanonicalDocCitation('AWS', q);
  assert.equal(res.upgraded, true);
  assert.equal(res.docUrl, 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/');
});

test('synthesizeMissingFlashcards fills thin decks up to target minimum using multi-select first', () => {
  const mkQ = (i: number, multi = false): Question => ({
    id: `q-${i}`,
    examId: 'test-exam',
    domainId: i % 2 === 0 ? 'd1' : 'd2',
    prompt: `Scenario question number ${i} about configuring RBAC scope?`,
    options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
    correctIndices: multi ? [0, 1] : [0],
    multiSelect: multi,
    difficulty: 2,
    explanation: `Explanation for scenario ${i}.`,
    optionReasons: ['Correct', 'Wrong', 'Wrong', 'Wrong'],
    examTrap: `Trap ${i}`,
    docLabel: 'Docs',
    docUrl: 'https://learn.microsoft.com/en-us/azure/',
  });

  const track = {
    id: 'test-exam',
    code: 'TST-100',
    title: 'Test',
    shortTitle: 'Test',
    vendor: 'Microsoft',
    level: 'Associate',
    retakeFeeUsd: 165,
    officialQuestionCount: 50,
    officialDurationMinutes: 90,
    blueprintDate: '2026',
    passMark: { kind: 'scaled_1000', publishedValue: 700, referencePct: 70, label: '700/1000', explanation: '' },
    summary: '',
    domains: [],
    lessons: [],
    questions: [mkQ(1, true), mkQ(2), mkQ(3), mkQ(4), mkQ(5)],
    flashcards: [{ id: 'f1', examId: 'test-exam', domainId: 'd1', front: 'Existing', back: 'Back', nuance: 'N' }],
    labs: [],
  } as ExamTrack;

  const { flashcards, synthesizedCount } = synthesizeMissingFlashcards(track, 5);
  assert.equal(flashcards.length, 5);
  assert.equal(synthesizedCount, 4);
  // Multi-select question should be prioritized first
  assert.ok(flashcards[1].back.includes('Opt A + Opt B'));
});
