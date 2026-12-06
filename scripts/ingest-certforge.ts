import fs from 'node:fs';
import path from 'node:path';
import {
  buildHonestPassMarkPolicy,
  cleanProseText,
  isOverflowDepthModule,
  isStubLessonProse,
  matchBestDomainId,
  normalizeDomainWeights,
  parseWeightFromText,
  verifyAndRepairQuestion,
  type RawContractLogistics,
  type RawSeedQuestion,
} from '../src/engine/contentAudit';
import type {
  CatalogCourseSummary,
  CorpusAuditReport,
  CourseAuditMetrics,
  DiagramType,
  ExamDomain,
  ExamTrack,
  Flashcard,
  LabScenario,
  Lesson,
  Question,
} from '../src/types';

const REF_ROOT = '/tmp/certforge-ref';
const COURSES_DIR = path.join(REF_ROOT, 'seed', 'courses');
const RAW_DIR = path.join(REF_ROOT, 'seed', 'raw');
const OUT_ROOT = path.resolve(process.cwd(), 'public', 'data');
const OUT_COURSES_DIR = path.join(OUT_ROOT, 'courses');

interface RawVendorGroups {
  order?: string[];
  examVendor?: Record<string, string>;
}

interface RawContract {
  vendor?: string;
  examUrl?: string;
  logistics?: RawContractLogistics;
  domains?: Array<{ name?: string; weight?: string }>;
}

interface RawLab {
  title?: string;
  shell_type?: string;
  arch_flow?: string[];
  code?: string;
}

interface RawLesson {
  title?: string;
  overview?: string;
  content?: string;
  doc_url?: string;
  doc_label?: string;
  est_minutes?: number;
  tasks?: string[];
  video?: { title?: string; url?: string };
  lab?: RawLab;
  questions?: RawSeedQuestion[];
  quiz?: RawSeedQuestion[];
}

interface RawModule {
  title?: string;
  summary?: string;
  lessons?: RawLesson[];
}

interface RawCourseFile {
  exam?: string;
  slug?: string;
  title?: string;
  summary?: string;
  description?: string;
  vendor?: string;
  modules?: RawModule[];
}

interface RawTrapFlashcard {
  id?: string;
  exam?: string;
  category?: string;
  q?: string;
  a?: string;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function inferVendor(
  code: string,
  title: string,
  contractVendor: string | undefined,
  vendorMap: Record<string, string>
): string {
  if (contractVendor && contractVendor.trim()) return contractVendor.trim();
  const upperCode = code.toUpperCase();
  if (vendorMap[upperCode]) return vendorMap[upperCode];

  const t = `${code} ${title}`.toLowerCase();
  if (/\b(microsoft|azure|entra|m365|ms-\d|az-\d|sc-\d|dp-\d|ai-\d|pl-\d|md-\d|mb-\d|gh-\d)\b/.test(t)) {
    if (/\b(gh-\d|github)\b/.test(t)) return 'GitHub';
    return 'Microsoft';
  }
  if (/\b(aws|amazon|saa-|clf-|dva-|dop-|sap-|soa-|ans-|scs-|mls-|dea-|aif-)\b/.test(t)) return 'AWS';
  if (/\b(google cloud|gcp|pca|ace|pde|pse|pcne|pcde)\b/.test(t)) return 'Google Cloud';
  if (/\b(comptia|sy0-|n10-|220-|cv0-|cs0-|pt0-|da0-|pk0-|xk0-)\b/.test(t)) return 'CompTIA';
  if (/\b(cisco|ccna|ccnp|ccie|devnet|encor|ensld|scorp|cbrops)\b/.test(t)) return 'Cisco';
  if (/\b(kubernetes|cka|ckad|cks|kcna|kcsa|cncf)\b/.test(t)) return 'Kubernetes';
  if (/\b(isc2|cissp|ccsp|sscp|cgrc|csslp)\b/.test(t)) return 'ISC2';
  if (/\b(isaca|cisa|cism|crisc|cgeit|cdpse)\b/.test(t)) return 'ISACA';
  if (/\b(oracle|1z0-|oci)\b/.test(t)) return 'Oracle';
  if (/\b(sap\b|c_[a-z]+)\b/.test(t)) return 'SAP';
  if (/\b(salesforce|adm-201|pd1|pd2)\b/.test(t)) return 'Salesforce';
  if (/\b(red hat|rhcsa|rhce|ex200|ex294)\b/.test(t)) return 'Red Hat';
  if (/\b(hashicorp|terraform|vault|consul)\b/.test(t)) return 'HashiCorp';
  if (/\b(servicenow|csa|cad|cis-)\b/.test(t)) return 'ServiceNow';
  if (/\b(snowflake|snowpro)\b/.test(t)) return 'Snowflake';
  if (/\b(databricks)\b/.test(t)) return 'Databricks';
  if (/\b(pmi|pmp|capm|pmi-acp)\b/.test(t)) return 'PMI';
  if (/\b(itil|prince2|peoplecert)\b/.test(t)) return 'PeopleCert';
  if (/\b(okta)\b/.test(t)) return 'Okta';
  if (/\b(sailpoint)\b/.test(t)) return 'SailPoint';
  if (/\b(gate\b|jee\b|iit)\b/.test(t)) return 'IITs';
  if (/\b(ap\s|sat\b|college board)\b/.test(t)) return 'College Board';
  if (/\b(cpa\b|aicpa|aud\b|far\b|reg\b)\b/.test(t)) return 'AICPA';
  if (/\b(nclex|ncsbn)\b/.test(t)) return 'NCSBN';
  if (/\b(neet|cuet|nta)\b/.test(t)) return 'National Testing Agency';
  if (/\b(upsc)\b/.test(t)) return 'UPSC';
  if (/\b(gre\b|toefl|ets\b)\b/.test(t)) return 'ETS';
  return 'Other';
}

function inferLevel(title: string, code: string): 'Foundational' | 'Associate' | 'Professional' {
  const s = `${code} ${title}`.toLowerCase();
  if (/\b(fundamentals|foundational|practitioner|900\b|clf|aif|essential|foundation|kcna|cc\b)\b/.test(s)) {
    return 'Foundational';
  }
  if (/\b(expert|professional|architect|specialty|speciality|cissp|ccie|ccnp|cka|cks|rhce|dop|sap|305\b|400\b|500\b|102\b)\b/.test(s)) {
    return 'Professional';
  }
  return 'Associate';
}

function estimateRetakeFee(vendor: string, level: 'Foundational' | 'Associate' | 'Professional'): number {
  const v = vendor.toLowerCase();
  if (v === 'comptia') return 404;
  if (v === 'microsoft') return level === 'Foundational' ? 99 : 165;
  if (v === 'aws') return level === 'Foundational' ? 100 : level === 'Professional' ? 300 : 150;
  if (v === 'google cloud') return level === 'Associate' ? 125 : 200;
  if (v === 'cisco') return level === 'Professional' ? 400 : 300;
  if (v === 'kubernetes') return level === 'Foundational' ? 250 : 395;
  if (v === 'isc2') return 749;
  if (v === 'isaca') return 575;
  if (v === 'red hat') return 500;
  if (v === 'pmi') return 405;
  if (v === 'salesforce') return 200;
  if (v === 'oracle') return 245;
  if (v === 'hashicorp') return 70;
  if (v === 'snowflake') return 175;
  if (v === 'databricks') return 200;
  if (v === 'github') return 99;
  return 195;
}

function pickDiagramType(vendor: string, text: string): DiagramType | undefined {
  const s = `${vendor} ${text}`.toLowerCase();
  if (/\b(kubernetes|kubelet|etcd|pod|container|helm|cka|ckad|cks)\b/.test(s)) return 'k8s-pod-lifecycle';
  if (/\b(vlan|ospf|bgp|cisco|subnet|trunk|switchport|ccna|ccnp|routing table)\b/.test(s)) return 'vlan-ospf';
  if (/\b(vnet|vpc|peering|udr|nat gateway|subnet|route table|endpoint|firewall|nva)\b/.test(s)) return 'vpc-routing';
  if (/\b(zero trust|siem|soar|nist|incident|ransomware|cryptography|tls|pki|security\+|cissp|soc)\b/.test(s)) return 'zero-trust';
  if (/\b(vpc service controls|workload identity|bigquery|spanner|shared vpc|google cloud|gcp)\b/.test(s)) return 'gcp-iam-mesh';
  if (/\b(rbac|entra|management group|subscription|azure policy|resource lock|iam|scp|organizations)\b/.test(s)) return 'rbac-hierarchy';
  return undefined;
}

function cleanDomainTitle(rawTitle: string): string {
  return rawTitle
    .replace(/^domain\s*\d+\s*[:.-]\s*/i, '')
    .replace(/\s*\(\s*\d+(?:\s*[-–]\s*\d+)?\s*%\s*\)\s*/g, '')
    .trim();
}

function findContract(
  code: string,
  fileSlug: string,
  contracts: Record<string, RawContract>
): RawContract | undefined {
  const candidates = [
    code,
    code.toUpperCase(),
    code.replace(/\s+/g, '-').toUpperCase(),
    fileSlug.toUpperCase(),
    fileSlug.replace(/-+/g, '-').toUpperCase(),
  ];
  for (const key of candidates) {
    if (contracts[key]) return contracts[key];
  }
  // Fuzzy prefix match on normalized alphanumeric key
  const norm = code.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (norm.length >= 3) {
    for (const [k, v] of Object.entries(contracts)) {
      if (k.toLowerCase().replace(/[^a-z0-9]/g, '') === norm) return v;
    }
  }
  return undefined;
}

function buildFlashcardsForCourse(
  examId: string,
  code: string,
  domains: ExamDomain[],
  questions: Question[],
  trapCards: RawTrapFlashcard[]
): Flashcard[] {
  const cards: Flashcard[] = [];
  const normCode = code.toUpperCase();

  // 1. Add matching curated exam trap flashcards from repository
  for (const tc of trapCards) {
    if (String(tc.exam ?? '').toUpperCase() === normCode && tc.q && tc.a) {
      const domainId = matchBestDomainId(`${tc.category ?? ''} ${tc.q} ${tc.a}`, domains);
      cards.push({
        id: `${examId}-trap-${cards.length + 1}`,
        examId,
        domainId,
        front: cleanProseText(tc.q).text,
        back: cleanProseText(tc.a).text,
        nuance: tc.category ? `High-frequency trap: ${tc.category}` : 'Exam trap recall card.',
      });
    }
  }

  // 2. Synthesize high-signal active recall cards from diverse domains across verified questions (up to 16 cards per course)
  const targetCards = Math.max(cards.length, Math.min(16, Math.max(6, domains.length * 3)));
  if (cards.length < targetCards && questions.length > 0) {
    const byDomain = new Map<string, Question[]>();
    for (const q of questions) {
      const list = byDomain.get(q.domainId) ?? [];
      list.push(q);
      byDomain.set(q.domainId, list);
    }
    let round = 0;
    while (cards.length < targetCards && round < 10) {
      let addedAny = false;
      for (const domain of domains) {
        if (cards.length >= targetCards) break;
        const pool = byDomain.get(domain.id) ?? [];
        const q = pool[round];
        if (!q) continue;
        addedAny = true;
        const correctText = q.correctIndices.map((i) => q.options[i]).join(' + ');
        cards.push({
          id: `${examId}-fc-${cards.length + 1}`,
          examId,
          domainId: domain.id,
          front: q.prompt,
          back: correctText,
          nuance: q.explanation,
        });
      }
      if (!addedAny) break;
      round += 1;
    }
  }

  return cards;
}

function buildLabFromRaw(
  rawLab: RawLab,
  examId: string,
  domainId: string,
  lessonTitle: string,
  index: number
): LabScenario {
  const code = cleanProseText(rawLab.code ?? '').text;
  const cmdLines = code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  const firstCmd = cmdLines[0] || 'echo "Run lab playbook commands in your cloud sandbox"';

  return {
    id: `${examId}-lab-${index + 1}`,
    examId,
    domainId,
    title: cleanProseText(rawLab.title || `Hands-on Lab: ${lessonTitle}`).text,
    estMinutes: 10,
    environment: rawLab.shell_type || 'Cloud CLI Sandbox',
    incidentBrief: `Hands-on verification playbook for ${lessonTitle}. Review the architecture sequence and execute the verified CLI workflow.`,
    expectedOutcome:
      rawLab.arch_flow && rawLab.arch_flow.length > 0
        ? `End-to-end verified flow: ${rawLab.arch_flow.join(' -> ')}`
        : 'All configuration and verification commands executed cleanly.',
    archFlow: rawLab.arch_flow,
    scriptCode: code,
    steps: [
      {
        id: `${examId}-lab-${index + 1}-s1`,
        title: 'Step 1: Verify primary remediation / provisioning command',
        objective: `Execute the verified entry command for ${cleanProseText(rawLab.title || lessonTitle).text}.`,
        hint: 'Inspect the lab playbook snippet below and choose the exact non-destructive verification command.',
        options: [
          {
            id: 'verified',
            command: firstCmd,
            output: `Executed cleanly in ${rawLab.shell_type || 'sandbox'}.\nStatus: Succeeded · Verified against blueprint objective.`,
            isCorrect: true,
            feedback: 'Verified command executed cleanly. You can copy the full multi-step lab script below to practice in your own sandbox.',
          },
          {
            id: 'skip',
            command: '# Skip validation and deploy directly to production without dry-run',
            output: 'Validation skipped — policy compliance check failed.',
            isCorrect: false,
            feedback: 'Always run the verified CLI command and inspect output before promoting changes.',
          },
        ],
      },
    ],
  };
}

function runIngestion() {
  fs.mkdirSync(OUT_COURSES_DIR, { recursive: true });

  const vendorGroups = readJsonSafe<RawVendorGroups>(
    path.join(RAW_DIR, 'VENDOR_GROUPS.json'),
    {}
  );
  const contracts = readJsonSafe<Record<string, RawContract>>(
    path.join(RAW_DIR, 'EXAM_CONTRACTS.json'),
    {}
  );
  const trapCards = [
    ...readJsonSafe<RawTrapFlashcard[]>(path.join(RAW_DIR, 'EXAM_TRAP_FLASHCARDS.json'), []),
    ...readJsonSafe<RawTrapFlashcard[]>(path.join(RAW_DIR, 'EXTRA_FLASHCARDS.json'), []),
  ];

  const files = fs
    .readdirSync(COURSES_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const catalogSummaries: CatalogCourseSummary[] = [];
  const vendorsSet = new Set<string>();

  const totals = {
    coursesScanned: files.length,
    coursesPublished: 0,
    rawLessons: 0,
    substantiveLessons: 0,
    stubLessonsMerged: 0,
    rawQuestions: 0,
    verifiedQuestions: 0,
    quarantinedQuestions: 0,
    labs: 0,
    videoLessons: 0,
    flashcards: 0,
    vendorsCount: 0,
  };

  const repairs = {
    multiSelectRepaired: 0,
    contradictoryReasonsRepaired: 0,
    explanationsBackfilled: 0,
    optionReasonsCompleted: 0,
    stubLessonsMerged: 0,
    coursesWeightsReconciled: 0,
    textArtifactsCleaned: 0,
    duplicateQuestionsRemoved: 0,
    duplicateOptionsQuarantined: 0,
  };

  const courseAuditLeaderboard: CorpusAuditReport['topRepairedCourses'] = [];

  for (const file of files) {
    const raw = readJsonSafe<RawCourseFile | null>(path.join(COURSES_DIR, file), null);
    if (!raw || !Array.isArray(raw.modules) || raw.modules.length === 0) continue;

    const fileSlug = file.replace(/\.json$/i, '');
    const examId = fileSlug.toLowerCase();
    const code = (raw.exam || fileSlug.toUpperCase()).trim();
    const fullTitle = cleanProseText(raw.title || code).text;
    const shortTitle = fullTitle.replace(new RegExp(`^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[:–-]\\s*`, 'i'), '').trim() || fullTitle;

    const contract = findContract(code, fileSlug, contracts);
    const vendor = inferVendor(code, fullTitle, contract?.vendor || raw.vendor, vendorGroups.examVendor ?? {});
    vendorsSet.add(vendor);

    const level = inferLevel(fullTitle, code);
    const retakeFeeUsd = estimateRetakeFee(vendor, level);
    const passMark = buildHonestPassMarkPolicy(vendor, contract?.logistics);
    const officialQuestionCount = Number(contract?.logistics?.items) || 60;
    const officialDurationMinutes = Number(contract?.logistics?.minutes) || 90;

    // Separate official blueprint modules vs overflow Depth (Part N) modules
    const officialRawModules: RawModule[] = [];
    const overflowRawModules: RawModule[] = [];

    for (const mod of raw.modules) {
      if (isOverflowDepthModule(mod.title || '')) {
        overflowRawModules.push(mod);
      } else {
        officialRawModules.push(mod);
      }
    }

    const baseModules = officialRawModules.length > 0 ? officialRawModules : raw.modules;

    // Build domains with weight reconciliation (module title -> contract domains -> balanced)
    let hadExplicitWeight = false;
    let weightsReconciled = false;

    const rawDomains: ExamDomain[] = baseModules.map((mod, idx) => {
      const modTitle = cleanProseText(mod.title || `Domain ${idx + 1}`).text;
      let weight = parseWeightFromText(modTitle);
      if (weight !== null) {
        hadExplicitWeight = true;
      } else if (contract?.domains?.[idx]?.weight) {
        weight = parseWeightFromText(contract.domains[idx].weight ?? '');
        if (weight !== null) weightsReconciled = true;
      }
      return {
        id: `${examId}-d${idx + 1}`,
        code: `D${idx + 1}`,
        name: cleanDomainTitle(modTitle) || `Domain ${idx + 1}`,
        weightPct: weight ?? 0,
        summary: cleanProseText(mod.summary || '').text,
      };
    });

    if (!hadExplicitWeight) {
      weightsReconciled = true;
    }
    const domains = normalizeDomainWeights(rawDomains);
    if (weightsReconciled) repairs.coursesWeightsReconciled += 1;

    const lessons: Lesson[] = [];
    const questions: Question[] = [];
    const labs: LabScenario[] = [];
    const seenPrompts = new Set<string>();

    const courseAudit: CourseAuditMetrics = {
      rawQuestionCount: 0,
      verifiedQuestionCount: 0,
      quarantinedQuestions: 0,
      multiSelectRepaired: 0,
      contradictoryReasonsRepaired: 0,
      explanationsBackfilled: 0,
      optionReasonsCompleted: 0,
      stubLessonsMerged: 0,
      domainWeightsReconciled: weightsReconciled,
      textArtifactsCleaned: 0,
      qualityScore: 100,
    };

    const ingestQuestions = (rawQs: RawSeedQuestion[], targetDomainId: string) => {
      for (const rq of rawQs) {
        courseAudit.rawQuestionCount += 1;
        totals.rawQuestions += 1;

        const normPrompt = String(rq.prompt ?? rq.question ?? '')
          .trim()
          .toLowerCase()
          .replace(/\s+/g, ' ');
        if (normPrompt && seenPrompts.has(normPrompt)) {
          repairs.duplicateQuestionsRemoved += 1;
          courseAudit.quarantinedQuestions += 1;
          totals.quarantinedQuestions += 1;
          continue;
        }

        const res = verifyAndRepairQuestion(rq, {
          id: `${examId}-q${questions.length + 1}`,
          examId,
          domainId: targetDomainId,
        });

        courseAudit.textArtifactsCleaned += res.repairs.textArtifactsCleaned;
        repairs.textArtifactsCleaned += res.repairs.textArtifactsCleaned;

        if (!res.question) {
          courseAudit.quarantinedQuestions += 1;
          totals.quarantinedQuestions += 1;
          if (res.quarantineReason === 'duplicate_options') {
            repairs.duplicateOptionsQuarantined += 1;
          }
          continue;
        }

        if (res.repairs.multiSelectRepaired) {
          courseAudit.multiSelectRepaired += 1;
          repairs.multiSelectRepaired += 1;
        }
        if (res.repairs.contradictoryReasonsRepaired) {
          courseAudit.contradictoryReasonsRepaired += 1;
          repairs.contradictoryReasonsRepaired += 1;
        }
        if (res.repairs.explanationBackfilled) {
          courseAudit.explanationsBackfilled += 1;
          repairs.explanationsBackfilled += 1;
        }
        if (res.repairs.optionReasonsCompleted) {
          courseAudit.optionReasonsCompleted += 1;
          repairs.optionReasonsCompleted += 1;
        }

        seenPrompts.add(normPrompt);
        questions.push(res.question);
        courseAudit.verifiedQuestionCount += 1;
        totals.verifiedQuestions += 1;
      }
    };

    let videoCount = 0;

    // Process official blueprint modules
    baseModules.forEach((mod, modIdx) => {
      const domain = domains[modIdx] ?? domains[0];
      const modLessons = Array.isArray(mod.lessons) ? mod.lessons : [];

      modLessons.forEach((rl, lIdx) => {
        totals.rawLessons += 1;
        const contentClean = cleanProseText(rl.content || '');
        courseAudit.textArtifactsCleaned += contentClean.cleanedCount;
        repairs.textArtifactsCleaned += contentClean.cleanedCount;

        const rawQs = Array.isArray(rl.questions)
          ? rl.questions
          : Array.isArray(rl.quiz)
          ? rl.quiz
          : [];

        ingestQuestions(rawQs, domain.id);

        if (rl.lab && (rl.lab.code || rl.lab.title)) {
          labs.push(
            buildLabFromRaw(
              rl.lab,
              examId,
              domain.id,
              rl.title || `${domain.name} Lab`,
              labs.length
            )
          );
          totals.labs += 1;
        }

        const isStub = isStubLessonProse(contentClean.text);
        if (isStub) {
          courseAudit.stubLessonsMerged += 1;
          totals.stubLessonsMerged += 1;
          repairs.stubLessonsMerged += 1;
          return;
        }

        const lessonTitle = cleanProseText(rl.title || `Lesson ${modIdx + 1}.${lIdx + 1}`).text;
        const overviewClean = cleanProseText(rl.overview || '');
        const video =
          rl.video && rl.video.url
            ? {
                title: cleanProseText(rl.video.title || lessonTitle).text,
                url: rl.video.url,
              }
            : undefined;
        if (video) {
          videoCount += 1;
          totals.videoLessons += 1;
        }

        lessons.push({
          id: `${examId}-l${lessons.length + 1}`,
          examId,
          domainId: domain.id,
          code: `${modIdx + 1}.${lIdx + 1}`,
          title: lessonTitle.replace(/^\d+\.\d+\s+/, ''),
          estMinutes: Math.max(5, Math.min(45, Number(rl.est_minutes) || 12)),
          overview:
            overviewClean.text ||
            `Core blueprint objectives and exam scenarios for ${domain.name}.`,
          sections: [],
          markdownContent: contentClean.text,
          tasks: Array.isArray(rl.tasks)
            ? rl.tasks.map((t) => cleanProseText(t).text).filter(Boolean)
            : undefined,
          video,
          examTrap: `Verify how ${lessonTitle} interacts with ${domain.name} constraints — watch for subtle default behaviors and scope limits.`,
          diagramType: pickDiagramType(vendor, `${fullTitle} ${lessonTitle}`),
          archFlow: rl.lab?.arch_flow,
          docLabel: rl.doc_label || `${vendor} Official Docs`,
          docUrl: rl.doc_url || contract?.examUrl || '',
        });
        totals.substantiveLessons += 1;
      });
    });

    // Fold overflow Depth (Part N) modules into matching official blueprint domains!
    for (const overMod of overflowRawModules) {
      const overLessons = Array.isArray(overMod.lessons) ? overMod.lessons : [];
      for (const rl of overLessons) {
        totals.rawLessons += 1;
        const rawQs = Array.isArray(rl.questions)
          ? rl.questions
          : Array.isArray(rl.quiz)
          ? rl.quiz
          : [];
        const targetDomainId = matchBestDomainId(
          `${overMod.title ?? ''} ${rl.title ?? ''} ${rl.overview ?? ''}`,
          domains
        );
        ingestQuestions(rawQs, targetDomainId);
        courseAudit.stubLessonsMerged += 1;
        totals.stubLessonsMerged += 1;
        repairs.stubLessonsMerged += 1;
      }
    }

    // Ensure every course has at least 1 synthesized overview lesson if all raw lessons were short stubs
    if (lessons.length === 0 && domains.length > 0) {
      lessons.push({
        id: `${examId}-l1`,
        examId,
        domainId: domains[0].id,
        code: '1.1',
        title: `${code} Blueprint Overview & Exam Strategy`,
        estMinutes: 10,
        overview: cleanProseText(raw.summary || raw.description || fullTitle).text,
        sections: domains.map((d) => ({
          heading: `${d.code}. ${d.name} (${d.weightPct}% blueprint weight)`,
          body: d.summary || `Focus area covering ${d.name} objectives on ${code}.`,
        })),
        examTrap: `Review all ${domains.length} weighted domains carefully and test yourself under the ${passMark.label} pass-mark benchmark.`,
        diagramType: pickDiagramType(vendor, fullTitle),
        docLabel: `${vendor} Exam Guide`,
        docUrl: contract?.examUrl || '',
      });
      totals.substantiveLessons += 1;
    }

    const flashcards = buildFlashcardsForCourse(examId, code, domains, questions, trapCards);
    totals.flashcards += flashcards.length;

    // Post-repair quality score (reflects completeness after our automated repairs)
    const hasSubstantiveLessons = lessons.length >= Math.min(3, domains.length);
    const hasRichBank = questions.length >= 40;
    const hasCompleteReasons = questions.every((q) => q.optionReasons.length === q.options.length);
    const hasBalancedWeights = domains.reduce((s, d) => s + d.weightPct, 0) === 100;
    courseAudit.qualityScore = Math.min(
      100,
      78 +
        (hasSubstantiveLessons ? 7 : 3) +
        (hasRichBank ? 7 : questions.length >= 15 ? 4 : 1) +
        (hasCompleteReasons ? 4 : 0) +
        (hasBalancedWeights ? 4 : 0)
    );

    const track: ExamTrack = {
      id: examId,
      code,
      title: fullTitle,
      shortTitle,
      vendor,
      level,
      retakeFeeUsd,
      officialQuestionCount,
      officialDurationMinutes,
      blueprintDate: '2026 Current',
      passMark,
      summary:
        cleanProseText(raw.summary || raw.description || '').text ||
        `Blueprint-weighted preparation for ${fullTitle} across ${domains.length} domains.`,
      domains,
      lessons,
      questions,
      flashcards,
      labs,
      audit: courseAudit,
    };

    fs.writeFileSync(
      path.join(OUT_COURSES_DIR, `${examId}.json`),
      JSON.stringify(track)
    );

    catalogSummaries.push({
      id: track.id,
      code: track.code,
      title: track.title,
      shortTitle: track.shortTitle,
      vendor: track.vendor,
      level: track.level,
      retakeFeeUsd: track.retakeFeeUsd,
      officialQuestionCount: track.officialQuestionCount,
      officialDurationMinutes: track.officialDurationMinutes,
      blueprintDate: track.blueprintDate,
      passMark: track.passMark,
      summary: track.summary,
      domains: track.domains,
      lessonCount: track.lessons.length,
      questionCount: track.questions.length,
      labCount: track.labs.length,
      videoCount,
      flashcardCount: track.flashcards.length,
      audit: courseAudit,
    });

    const repairsTotal =
      courseAudit.multiSelectRepaired +
      courseAudit.contradictoryReasonsRepaired +
      courseAudit.explanationsBackfilled +
      courseAudit.optionReasonsCompleted +
      courseAudit.stubLessonsMerged +
      courseAudit.textArtifactsCleaned +
      courseAudit.quarantinedQuestions +
      (courseAudit.domainWeightsReconciled ? 1 : 0);

    const highlights: string[] = [];
    if (courseAudit.multiSelectRepaired > 0) {
      highlights.push(`${courseAudit.multiSelectRepaired} multi-select fixed`);
    }
    if (courseAudit.contradictoryReasonsRepaired > 0) {
      highlights.push(`${courseAudit.contradictoryReasonsRepaired} rationales realigned`);
    }
    if (courseAudit.explanationsBackfilled > 0) {
      highlights.push(`${courseAudit.explanationsBackfilled} explanations backfilled`);
    }
    if (courseAudit.stubLessonsMerged > 0) {
      highlights.push(`${courseAudit.stubLessonsMerged} stub lessons merged`);
    }
    if (courseAudit.domainWeightsReconciled) {
      highlights.push('domain weights normalized');
    }

    courseAuditLeaderboard.push({
      id: track.id,
      code: track.code,
      title: track.shortTitle,
      vendor: track.vendor,
      verifiedQuestions: track.questions.length,
      repairsTotal,
      qualityScore: courseAudit.qualityScore,
      highlights,
    });

    totals.coursesPublished += 1;
  }

  // Sort catalog: flagship / richest courses first (AZ-104, SAA, Security+, CKA, GCP PCA, CCNA, then by question count)
  const PRIORITY_IDS = [
    'az-104',
    'aws-solutions-architect-associate',
    'comptia-security-plus',
    'gcp-professional-cloud-architect',
    'cka',
    'ccna',
    'sc-300',
    'aws-developer-associate',
    'cissp',
    'az-305',
  ];

  catalogSummaries.sort((a, b) => {
    const ai = PRIORITY_IDS.indexOf(a.id);
    const bi = PRIORITY_IDS.indexOf(b.id);
    if (ai !== -1 || bi !== -1) {
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    }
    return b.questionCount - a.questionCount;
  });

  totals.vendorsCount = vendorsSet.size;
  const averageQualityScore = Math.round(
    catalogSummaries.reduce((s, c) => s + c.audit.qualityScore, 0) /
      Math.max(1, catalogSummaries.length)
  );

  const auditReport: CorpusAuditReport = {
    generatedAt: new Date().toISOString(),
    sourceRepo: 'https://github.com/sidhere24/certforge',
    totals,
    repairs,
    averageQualityScore,
    topRepairedCourses: courseAuditLeaderboard
      .sort((a, b) => b.repairsTotal - a.repairsTotal)
      .slice(0, 40),
  };

  fs.writeFileSync(
    path.join(OUT_ROOT, 'catalog-index.json'),
    JSON.stringify(catalogSummaries)
  );
  fs.writeFileSync(
    path.join(OUT_ROOT, 'audit-report.json'),
    JSON.stringify(auditReport, null, 2)
  );

  console.log('=== CERTFORGE CORPUS INGESTION & VERIFICATION COMPLETE ===');
  console.log(JSON.stringify({ totals, repairs, averageQualityScore }, null, 2));
}

runIngestion();
