import fs from 'node:fs';
import path from 'node:path';
import {
  getFlagshipCaseStudiesForCourse,
  getFlagshipLabsForCourse,
  resolveCanonicalDocCitation,
  synthesizeMissingFlashcards,
  upgradeLabToMultiStep,
} from '../src/engine/corpusUpgrade.ts';
import type {
  CatalogCourseSummary,
  CorpusAuditReport,
  ExamTrack,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'public/data');
const COURSES_DIR = path.join(DATA_DIR, 'courses');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog-index.json');
const AUDIT_PATH = path.join(DATA_DIR, 'audit-report.json');

const catalog = JSON.parse(
  fs.readFileSync(CATALOG_PATH, 'utf8')
) as CatalogCourseSummary[];
const auditReport = JSON.parse(
  fs.readFileSync(AUDIT_PATH, 'utf8')
) as CorpusAuditReport;

let totalMultiStepLabsUpgraded = 0;
let totalFlagshipLabsAdded = 0;
let totalCanonicalDocsMapped = 0;
let totalFlashcardsSynthesized = 0;
let totalLabsPublished = 0;
let totalFlashcardsPublished = 0;
let totalCaseStudiesPublished = 0;

for (const summary of catalog) {
  const coursePath = path.join(COURSES_DIR, `${summary.id}.json`);
  if (!fs.existsSync(coursePath)) continue;

  const track = JSON.parse(fs.readFileSync(coursePath, 'utf8')) as ExamTrack;

  // 1. Upgrade existing single-step CLI labs into multi-step interactive troubleshooting flows
  let courseMultiStepUpgraded = 0;
  track.labs = track.labs.map((lab) => {
    const res = upgradeLabToMultiStep(lab);
    if (res.upgraded) courseMultiStepUpgraded++;
    return res.lab;
  });

  // 2. Add authentic multi-step CLI labs for flagship tracks that had 0 labs
  if (track.labs.length === 0) {
    const flagshipLabs = getFlagshipLabsForCourse(track);
    if (flagshipLabs.length > 0) {
      track.labs = flagshipLabs;
      totalFlagshipLabsAdded += flagshipLabs.length;
    }
  }

  // 3. Attach authentic split-screen Case Study bundles for flagship tracks
  const caseStudies = getFlagshipCaseStudiesForCourse(track);
  if (caseStudies.length > 0) {
    track.caseStudies = caseStudies;
    totalCaseStudiesPublished += caseStudies.length;
  }

  // 4. Upgrade generic search URLs to canonical vendor documentation URLs
  let courseDocsMapped = 0;
  track.questions = track.questions.map((q) => {
    const mapped = resolveCanonicalDocCitation(track.vendor, q);
    if (mapped.upgraded) {
      courseDocsMapped++;
      return { ...q, docUrl: mapped.docUrl, docLabel: mapped.docLabel };
    }
    return q;
  });

  // 5. Enrich thin flashcard decks (< 15 cards) with high-yield exam-trap cards
  const { flashcards, synthesizedCount } = synthesizeMissingFlashcards(track, 15);
  track.flashcards = flashcards;

  // Update per-course audit metrics & catalog summary
  if (track.audit) {
    track.audit.multiStepLabsUpgraded =
      (track.audit.multiStepLabsUpgraded ?? 0) + courseMultiStepUpgraded;
    track.audit.canonicalDocsMapped =
      (track.audit.canonicalDocsMapped ?? 0) + courseDocsMapped;
    track.audit.flashcardsSynthesized =
      (track.audit.flashcardsSynthesized ?? 0) + synthesizedCount;
  }

  summary.labCount = track.labs.length;
  summary.flashcardCount = track.flashcards.length;
  summary.caseStudyCount = track.caseStudies?.length ?? 0;
  summary.audit.multiStepLabsUpgraded =
    (summary.audit.multiStepLabsUpgraded ?? 0) + courseMultiStepUpgraded;
  summary.audit.canonicalDocsMapped =
    (summary.audit.canonicalDocsMapped ?? 0) + courseDocsMapped;
  summary.audit.flashcardsSynthesized =
    (summary.audit.flashcardsSynthesized ?? 0) + synthesizedCount;

  totalMultiStepLabsUpgraded += courseMultiStepUpgraded;
  totalCanonicalDocsMapped += courseDocsMapped;
  totalFlashcardsSynthesized += synthesizedCount;
  totalLabsPublished += track.labs.length;
  totalFlashcardsPublished += track.flashcards.length;

  fs.writeFileSync(coursePath, JSON.stringify(track), 'utf8');
}

auditReport.totals.labs = totalLabsPublished;
auditReport.totals.flashcards = totalFlashcardsPublished;
auditReport.totals.caseStudies = totalCaseStudiesPublished;
auditReport.repairs.multiStepLabsUpgraded =
  (auditReport.repairs.multiStepLabsUpgraded ?? 0) + totalMultiStepLabsUpgraded;
auditReport.repairs.flagshipLabsAdded =
  (auditReport.repairs.flagshipLabsAdded ?? 0) + totalFlagshipLabsAdded;
auditReport.repairs.canonicalDocsMapped =
  (auditReport.repairs.canonicalDocsMapped ?? 0) + totalCanonicalDocsMapped;
auditReport.repairs.flashcardsSynthesized =
  (auditReport.repairs.flashcardsSynthesized ?? 0) + totalFlashcardsSynthesized;
auditReport.generatedAt = new Date().toISOString();

fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog), 'utf8');
fs.writeFileSync(AUDIT_PATH, JSON.stringify(auditReport, null, 2), 'utf8');

console.log('Pass #2 Corpus Upgrade Complete:', {
  coursesProcessed: catalog.length,
  totalMultiStepLabsUpgraded,
  totalFlagshipLabsAdded,
  totalLabsPublished,
  totalCaseStudiesPublished,
  totalCanonicalDocsMapped,
  totalFlashcardsSynthesized,
  totalFlashcardsPublished,
});
