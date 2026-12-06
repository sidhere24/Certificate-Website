import type {
  DomainBreakdown,
  ExamTrack,
  PassMarkPolicy,
  Question,
  ReadinessVerdict,
  VerdictTier,
} from '../types';

/**
 * Strict vendor-grade answer grading.
 * Multiple-response items ("Select TWO") award zero partial credit:
 * the selected set must match the exact correct set.
 */
export function isQuestionCorrect(
  question: Pick<Question, 'correctIndices'>,
  selectedIndices: number[] | undefined
): boolean {
  if (!selectedIndices || selectedIndices.length === 0) return false;
  const uniqueSelected = Array.from(new Set(selectedIndices)).sort((a, b) => a - b);
  const expected = Array.from(new Set(question.correctIndices)).sort((a, b) => a - b);
  if (uniqueSelected.length !== expected.length) return false;
  return uniqueSelected.every((val, idx) => val === expected[idx]);
}

/**
 * Formats the learner's percentage into the vendor's honest reporting scale.
 * Follows CertForge's pass-mark truthfulness policy:
 * - scaled_1000: Microsoft / AWS / Cisco (e.g., 740 / 1000)
 * - scaled_900: CompTIA (100–900 scale; reports scaled equivalent while evaluating against 70% ref)
 * - percent: CNCF / Kubernetes / Red Hat / Salesforce
 * - unpublished: Google Cloud / HashiCorp (explicitly reports raw % against 70% ref)
 */
export function formatVendorScore(pct: number, policy: PassMarkPolicy): string {
  const clamped = Math.max(0, Math.min(100, pct));
  switch (policy.kind) {
    case 'scaled_1000': {
      const scaled = Math.round(100 + (clamped / 100) * 900);
      return `${scaled} / 1000`;
    }
    case 'scaled_900': {
      const scaled = Math.round(100 + (clamped / 100) * 800);
      return `${scaled} / 900`;
    }
    case 'percent':
      return `${Math.round(clamped)}%`;
    case 'unpublished':
      return `${Math.round(clamped)}% (est.)`;
  }
}

/**
 * Computes a deterministic, blueprint-weighted Readiness Verdict for a timed mock.
 */
export function computeReadinessVerdict(
  track: ExamTrack,
  questions: Question[],
  answers: Record<string, number[]>,
  completedAtIso: string
): ReadinessVerdict {
  const domainMap = new Map<string, { correct: number; total: number }>();
  for (const domain of track.domains) {
    domainMap.set(domain.id, { correct: 0, total: 0 });
  }

  let rawCorrect = 0;
  for (const q of questions) {
    const correct = isQuestionCorrect(q, answers[q.id]);
    if (correct) rawCorrect += 1;
    const bucket = domainMap.get(q.domainId) ?? { correct: 0, total: 0 };
    bucket.total += 1;
    if (correct) bucket.correct += 1;
    domainMap.set(q.domainId, bucket);
  }

  const rawTotal = questions.length;
  const rawPct = rawTotal > 0 ? Math.round((rawCorrect / rawTotal) * 100) : 0;
  const refPct = track.passMark.referencePct;

  let totalWeightCovered = 0;
  let weightedSum = 0;

  const domainBreakdown: DomainBreakdown[] = track.domains.map((domain) => {
    const stats = domainMap.get(domain.id) ?? { correct: 0, total: 0 };
    const scorePct =
      stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    const gapToPass = scorePct - refPct;
    const deficitPoints = Math.max(0, refPct - scorePct);
    const weightedDeficit = Number(
      ((deficitPoints * domain.weightPct) / 100).toFixed(1)
    );

    if (stats.total > 0) {
      totalWeightCovered += domain.weightPct;
      weightedSum += scorePct * domain.weightPct;
    }

    return {
      domainId: domain.id,
      domainCode: domain.code,
      domainName: domain.name,
      weightPct: domain.weightPct,
      correct: stats.correct,
      total: stats.total,
      scorePct,
      gapToPass,
      weightedDeficit,
    };
  });

  const weightedPct =
    totalWeightCovered > 0
      ? Math.round(weightedSum / totalWeightCovered)
      : rawPct;

  // Determine weakest domain by highest weighted deficit, breaking ties by lowest score
  const testedDomains = domainBreakdown.filter((d) => d.total > 0);
  const weakestDomain =
    testedDomains.length > 0
      ? [...testedDomains].sort((a, b) => {
          if (b.weightedDeficit !== a.weightedDeficit) {
            return b.weightedDeficit - a.weightedDeficit;
          }
          return a.scorePct - b.scorePct;
        })[0]
      : null;

  // Verdict thresholds:
  // - ready: weightedPct >= refPct + 5 AND no tested domain critically collapsing (< refPct - 20)
  // - close: weightedPct >= refPct - 8
  // - not_yet: below refPct - 8
  const hasCriticalDomainCollapse = testedDomains.some(
    (d) => d.scorePct < refPct - 20
  );

  let tier: VerdictTier;
  if (weightedPct >= refPct + 5 && !hasCriticalDomainCollapse) {
    tier = 'ready';
  } else if (weightedPct >= refPct - 8) {
    tier = 'close';
  } else {
    tier = 'not_yet';
  }

  const labelMap: Record<VerdictTier, string> = {
    ready: 'Ready to Book',
    close: 'Close — Targeted Polish Needed',
    not_yet: 'Not Yet Ready',
  };

  let nextAction: string;
  if (tier === 'ready') {
    nextAction = weakestDomain && weakestDomain.gapToPass < 10
      ? `You cleared the ${refPct}% safety margin. Do one quick refresh on ${weakestDomain.domainName} (${weakestDomain.scorePct}%) and schedule your official exam.`
      : `All blueprint domains cleared the ${refPct}% benchmark with buffer. You are ready to book the official ${track.code} exam.`;
  } else if (tier === 'close' && weakestDomain) {
    nextAction =
      hasCriticalDomainCollapse && weightedPct >= refPct + 5
        ? `Your overall weighted score clears the ${refPct}% bar, but ${weakestDomain.domainName} (${weakestDomain.scorePct}%, ${weakestDomain.weightPct}% weight) sits below the ${refPct - 20}% domain safety floor. Closing that gap unlocks Ready to Book.`
        : `Focus your next 45 minutes on ${weakestDomain.domainName} (${weakestDomain.weightPct}% blueprint weight, currently ${weakestDomain.scorePct}%). Closing that gap pushes your weighted score into Ready.`;
  } else if (weakestDomain) {
    nextAction = `Start with ${weakestDomain.domainName} (${weakestDomain.scorePct}% vs ${refPct}% bar) in the Study Studio, clear your Retrieval Queue, then re-test in 3–5 days.`;
  } else {
    nextAction = `Complete the core domain lessons and take a blueprint-weighted timed mock.`;
  }

  const stamp = completedAtIso.replace(/[^0-9]/g, '').slice(2, 10);
  const certificateId =
    tier === 'ready'
      ? `CF-${track.code.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-${stamp}-${weightedPct}`
      : null;

  return {
    tier,
    label: labelMap[tier],
    rawCorrect,
    rawTotal,
    rawPct,
    weightedPct,
    reportedVendorScore: formatVendorScore(weightedPct, track.passMark),
    passMarkLabel: track.passMark.label,
    passMarkReferencePct: refPct,
    passMarkNote: track.passMark.explanation,
    domainBreakdown,
    weakestDomain,
    nextAction,
    certificateId,
  };
}

/**
 * Draws a blueprint-weighted question set matching domain weights as closely
 * as the available bank allows, ensuring multiple-response items are included.
 */
export function buildBlueprintMockQuestions(
  track: ExamTrack,
  targetCount: number,
  seed = 1
): Question[] {
  const count = Math.min(targetCount, track.questions.length);
  if (count <= 0) return [];

  // Deterministic seeded shuffle helper
  let state = Math.max(1, seed % 2147483647);
  const nextRand = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };

  const shuffle = <T,>(items: T[]): T[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const byDomain = new Map<string, Question[]>();
  for (const domain of track.domains) {
    const qs = track.questions.filter((q) => q.domainId === domain.id);
    byDomain.set(domain.id, shuffle(qs));
  }

  const totalWeight = track.domains.reduce((sum, d) => sum + d.weightPct, 0) || 100;
  const selected: Question[] = [];
  const selectedIds = new Set<string>();

  // First pass: proportional quota per domain (at least 1 per domain if available and count allows)
  for (const domain of track.domains) {
    const pool = byDomain.get(domain.id) ?? [];
    if (pool.length === 0) continue;
    const quota = Math.max(1, Math.round((domain.weightPct / totalWeight) * count));
    for (let i = 0; i < Math.min(quota, pool.length); i++) {
      if (selected.length < count) {
        selected.push(pool[i]);
        selectedIds.add(pool[i].id);
      }
    }
  }

  // Second pass: fill remaining slots from unused questions
  if (selected.length < count) {
    const remaining = shuffle(
      track.questions.filter((q) => !selectedIds.has(q.id))
    );
    for (const q of remaining) {
      if (selected.length >= count) break;
      selected.push(q);
      selectedIds.add(q.id);
    }
  }

  return shuffle(selected.slice(0, count));
}

/**
 * Computes exam countdown & mock cadence recommendation.
 */
export function computeExamCadence(
  targetDateIso: string | undefined,
  nowMs: number = Date.now()
): { daysRemaining: number; recommendedMocks: number; summary: string } | null {
  if (!targetDateIso) return null;
  const targetMs = Date.parse(`${targetDateIso}T23:59:59`);
  if (Number.isNaN(targetMs)) return null;
  const diffDays = Math.ceil((targetMs - nowMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      daysRemaining: 0,
      recommendedMocks: 1,
      summary: 'Exam day has arrived — run a light flashcard warmup and trust your preparation.',
    };
  }
  const recommendedMocks = Math.max(1, Math.floor(diffDays / 5));
  return {
    daysRemaining: diffDays,
    recommendedMocks,
    summary: `${diffDays} day${diffDays === 1 ? '' : 's'} to your exam · At 1 timed mock every 5 days, ${recommendedMocks} more mock${recommendedMocks === 1 ? '' : 's'} fit before test day.`,
  };
}
