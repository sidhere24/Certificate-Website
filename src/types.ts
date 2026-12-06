export type VendorId =
  | 'Microsoft'
  | 'AWS'
  | 'CompTIA'
  | 'Google Cloud'
  | 'CNCF'
  | 'Cisco';

export type PassMarkKind =
  | 'scaled_1000'
  | 'scaled_900'
  | 'percent'
  | 'unpublished';

export interface PassMarkPolicy {
  kind: PassMarkKind;
  publishedValue: number | null;
  referencePct: number;
  label: string;
  explanation: string;
}

export interface ExamDomain {
  id: string;
  code: string;
  name: string;
  weightPct: number;
  summary: string;
}

export interface Question {
  id: string;
  examId: string;
  domainId: string;
  prompt: string;
  options: string[];
  correctIndices: number[];
  multiSelect?: boolean;
  difficulty: 1 | 2 | 3;
  explanation: string;
  optionReasons: string[];
  examTrap: string;
  docLabel: string;
  docUrl: string;
}

export type DiagramType =
  | 'rbac-hierarchy'
  | 'vpc-routing'
  | 'zero-trust'
  | 'k8s-pod-lifecycle'
  | 'gcp-iam-mesh'
  | 'vlan-ospf';

export interface LessonSection {
  heading: string;
  body: string;
  keyPoints?: string[];
  commandSnippet?: string;
}

export interface Lesson {
  id: string;
  examId: string;
  domainId: string;
  code: string;
  title: string;
  estMinutes: number;
  overview: string;
  sections: LessonSection[];
  examTrap: string;
  diagramType: DiagramType;
  docLabel: string;
  docUrl: string;
}

export interface LabCommandOption {
  id: string;
  command: string;
  output: string;
  isCorrect: boolean;
  feedback: string;
}

export interface LabStep {
  id: string;
  title: string;
  objective: string;
  hint: string;
  options: LabCommandOption[];
}

export interface LabScenario {
  id: string;
  examId: string;
  domainId: string;
  title: string;
  estMinutes: number;
  environment: string;
  incidentBrief: string;
  expectedOutcome: string;
  steps: LabStep[];
}

export interface Flashcard {
  id: string;
  examId: string;
  domainId: string;
  front: string;
  back: string;
  nuance: string;
}

export interface ExamTrack {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  vendor: VendorId;
  level: 'Foundational' | 'Associate' | 'Professional';
  retakeFeeUsd: number;
  officialQuestionCount: number;
  officialDurationMinutes: number;
  blueprintDate: string;
  passMark: PassMarkPolicy;
  summary: string;
  domains: ExamDomain[];
  lessons: Lesson[];
  questions: Question[];
  flashcards: Flashcard[];
  labs: LabScenario[];
}

export type VerdictTier = 'ready' | 'close' | 'not_yet';

export interface DomainBreakdown {
  domainId: string;
  domainCode: string;
  domainName: string;
  weightPct: number;
  correct: number;
  total: number;
  scorePct: number;
  gapToPass: number;
  weightedDeficit: number;
}

export interface ReadinessVerdict {
  tier: VerdictTier;
  label: string;
  rawCorrect: number;
  rawTotal: number;
  rawPct: number;
  weightedPct: number;
  reportedVendorScore: string;
  passMarkLabel: string;
  passMarkReferencePct: number;
  passMarkNote: string;
  domainBreakdown: DomainBreakdown[];
  weakestDomain: DomainBreakdown | null;
  nextAction: string;
  certificateId: string | null;
}

export interface MockAttempt {
  id: string;
  examId: string;
  mode: 'sprint' | 'full';
  startedAt: string;
  completedAt: string;
  elapsedSeconds: number;
  questionIds: string[];
  answers: Record<string, number[]>;
  flaggedIds: string[];
  verdict: ReadinessVerdict;
}

export type MisconceptionTag =
  | 'Misread requirement'
  | 'Confused two services'
  | 'Missed scope or limit'
  | 'Rushed elimination';

export interface MistakeEntry {
  questionId: string;
  examId: string;
  domainId: string;
  missedAt: string;
  nextReviewAt: string;
  consecutiveCorrect: number;
  misconceptionTag?: MisconceptionTag;
  note: string;
  resolved: boolean;
}

export interface CardReviewState {
  cardId: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
  lastReviewedAt?: string;
}

export type Sm2Rating = 'again' | 'hard' | 'good' | 'easy';

export interface UserState {
  learnerName: string;
  activeExamId: string;
  examTargetDates: Record<string, string>;
  completedLessonIds: string[];
  lessonNotes: Record<string, string>;
  completedLabIds: string[];
  mockAttempts: MockAttempt[];
  mistakes: Record<string, MistakeEntry>;
  flashcardStates: Record<string, CardReviewState>;
  streakDays: number;
  dailyGoalMinutes: number;
  minutesStudiedToday: number;
  theme: 'light' | 'dark';
}
