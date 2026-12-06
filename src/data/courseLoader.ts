import type {
  CatalogCourseSummary,
  CorpusAuditReport,
  ExamTrack,
} from '../types';
import { EXAM_CATALOG, getExamById } from './catalog';

let catalogCache: CatalogCourseSummary[] | null = null;
let auditCache: CorpusAuditReport | null = null;
const courseCache = new Map<string, ExamTrack>();

function fallbackCatalog(): CatalogCourseSummary[] {
  return EXAM_CATALOG.map((t) => ({
    id: t.id,
    code: t.code,
    title: t.title,
    shortTitle: t.shortTitle,
    vendor: t.vendor,
    level: t.level,
    retakeFeeUsd: t.retakeFeeUsd,
    officialQuestionCount: t.officialQuestionCount,
    officialDurationMinutes: t.officialDurationMinutes,
    blueprintDate: t.blueprintDate,
    passMark: t.passMark,
    summary: t.summary,
    domains: t.domains,
    lessonCount: t.lessons.length,
    questionCount: t.questions.length,
    labCount: t.labs.length,
    videoCount: 0,
    flashcardCount: t.flashcards.length,
    audit: {
      rawQuestionCount: t.questions.length,
      verifiedQuestionCount: t.questions.length,
      quarantinedQuestions: 0,
      multiSelectRepaired: 0,
      contradictoryReasonsRepaired: 0,
      explanationsBackfilled: 0,
      optionReasonsCompleted: 0,
      stubLessonsMerged: 0,
      domainWeightsReconciled: false,
      textArtifactsCleaned: 0,
      qualityScore: 98,
    },
  }));
}

export async function loadCatalogIndex(): Promise<CatalogCourseSummary[]> {
  if (catalogCache) return catalogCache;
  try {
    const res = await fetch('/data/catalog-index.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as CatalogCourseSummary[];
    if (Array.isArray(data) && data.length > 0) {
      catalogCache = data;
      return data;
    }
  } catch {
    // Fallback cleanly to embedded starter tracks
  }
  catalogCache = fallbackCatalog();
  return catalogCache;
}

export async function loadAuditReport(): Promise<CorpusAuditReport | null> {
  if (auditCache) return auditCache;
  try {
    const res = await fetch('/data/audit-report.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as CorpusAuditReport;
    auditCache = data;
    return data;
  } catch {
    return null;
  }
}

export async function loadCourseById(examId: string): Promise<ExamTrack> {
  const cached = courseCache.get(examId);
  if (cached) return cached;

  try {
    const res = await fetch(`/data/courses/${encodeURIComponent(examId)}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const track = (await res.json()) as ExamTrack;
    if (track && track.id && Array.isArray(track.domains)) {
      courseCache.set(examId, track);
      return track;
    }
  } catch {
    // Fallback to embedded track if available
  }

  return getExamById(examId);
}
