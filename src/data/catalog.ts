import { computeReadinessVerdict } from '../engine/readiness';
import { createInitialCardState, recordMissedQuestion } from '../engine/srs';
import type { ExamTrack, Question, UserState } from '../types';
import { AWS_SAA_TRACK, AZ_104_TRACK } from './tracksAzureAws';
import {
  CCNA_TRACK,
  CKA_TRACK,
  GCP_PCA_TRACK,
  SECURITY_PLUS_TRACK,
} from './tracksSecurityCloud';

export const EXAM_CATALOG: ExamTrack[] = [
  AZ_104_TRACK,
  AWS_SAA_TRACK,
  SECURITY_PLUS_TRACK,
  GCP_PCA_TRACK,
  CKA_TRACK,
  CCNA_TRACK,
];

export function getExamById(examId: string): ExamTrack {
  return EXAM_CATALOG.find((e) => e.id === examId) ?? EXAM_CATALOG[0];
}

export function getQuestionById(questionId: string): Question | undefined {
  for (const track of EXAM_CATALOG) {
    const found = track.questions.find((q) => q.id === questionId);
    if (found) return found;
  }
  return undefined;
}

export function getAllQuestions(): Question[] {
  return EXAM_CATALOG.flatMap((t) => t.questions);
}

/**
 * Deterministic seed state for first launch so the Readiness Command Center
 * immediately showcases a realistic AZ-104 "Close" verdict with a clear
 * Virtual Networking gap, 2 due items in the Retrieval Queue, and due flashcards.
 */
export function createInitialUserState(): UserState {
  const now = new Date();
  const targetDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const completedAt = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const startedAt = new Date(
    now.getTime() - 2 * 24 * 60 * 60 * 1000 - 18 * 60 * 1000
  ).toISOString();

  // Baseline AZ-104 mock: strong on Identities, Storage, Compute, Monitor; weak on Networking (q7, q8 missed -> 68% weighted -> "Close")
  const baselineAnswers: Record<string, number[]> = {
    'az104-q1': [0], // correct (D1)
    'az104-q2': [0], // correct (D1)
    'az104-q3': [0], // correct (D2)
    'az104-q4': [0], // missed multi-select (only picked 1 of 2) (D2)
    'az104-q5': [0], // correct (D3)
    'az104-q6': [0], // correct (D3)
    'az104-q7': [0, 2], // missed (D4)
    'az104-q8': [1], // missed (D4)
    'az104-q9': [0], // correct (D4)
    'az104-q10': [0], // correct (D5)
  };

  const baselineVerdict = computeReadinessVerdict(
    AZ_104_TRACK,
    AZ_104_TRACK.questions,
    baselineAnswers,
    completedAt
  );

  const dueIso = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const flashcardStates: UserState['flashcardStates'] = {};
  for (const track of EXAM_CATALOG) {
    for (const card of track.flashcards) {
      flashcardStates[card.id] = createInitialCardState(card.id, dueIso);
    }
  }

  const m1 = recordMissedQuestion(
    undefined,
    'az104-q7',
    'az-104',
    'az104-d4',
    now.getTime() - 2 * 24 * 60 * 60 * 1000
  );
  m1.misconceptionTag = 'Missed scope or limit';
  m1.note = 'Forgot that Hub NVA NIC needs IP forwarding enabled in addition to spoke UDRs.';

  const m2 = recordMissedQuestion(
    undefined,
    'az104-q8',
    'az-104',
    'az104-d4',
    now.getTime() - 2 * 24 * 60 * 60 * 1000
  );
  m2.misconceptionTag = 'Confused two services';
  m2.note = 'Subnet NSG and NIC NSG both filter inbound traffic independently (AND logic).';

  const m3 = recordMissedQuestion(
    undefined,
    'az104-q4',
    'az-104',
    'az104-d2',
    now.getTime() - 2 * 24 * 60 * 60 * 1000
  );
  m3.misconceptionTag = 'Rushed elimination';
  m3.note = 'Multi-select requires BOTH rehydration AND waiting for async completion.';

  return {
    learnerName: 'Alex Mercer',
    activeExamId: 'az-104',
    examTargetDates: {
      'az-104': targetDate,
    },
    completedLessonIds: ['az104-l1', 'az104-l2'],
    lessonNotes: {
      'az104-l1':
        'Key rule: ReadOnly lock blocks storage account listKeys (POST). Always use CanNotDelete lock or Entra RBAC.',
    },
    completedLabIds: [],
    mockAttempts: [
      {
        id: 'mock-seed-az104-1',
        examId: 'az-104',
        mode: 'sprint',
        startedAt,
        completedAt,
        elapsedSeconds: 1080,
        questionIds: AZ_104_TRACK.questions.map((q) => q.id),
        answers: baselineAnswers,
        flaggedIds: ['az104-q7'],
        verdict: baselineVerdict,
      },
    ],
    mistakes: {
      'az104-q7': m1,
      'az104-q8': m2,
      'az104-q4': m3,
    },
    flashcardStates,
    streakDays: 5,
    dailyGoalMinutes: 30,
    minutesStudiedToday: 18,
    theme: 'light',
  };
}
