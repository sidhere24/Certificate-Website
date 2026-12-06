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

export interface AdaptiveDrawOptions {
  seenQuestionIds?: string[];
  missedQuestionIds?: string[];
  weakDomainIds?: string[];
}

/**
 * Draws a blueprint-weighted question set matching domain weights as closely
 * as the available bank allows, prioritizing unseen items and weak domains when provided.
 */
export function buildBlueprintMockQuestions(
  track: ExamTrack,
  targetCount: number,
  seed = 1,
  adaptive?: AdaptiveDrawOptions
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

  const seenSet = new Set(adaptive?.seenQuestionIds ?? []);
  const missedSet = new Set(adaptive?.missedQuestionIds ?? []);
  const weakSet = new Set(adaptive?.weakDomainIds ?? []);

  // Within each domain: prioritize due missed items -> completely unseen items -> previously seen items
  const prioritizePool = (qs: Question[]): Question[] => {
    const dueMissed = shuffle(qs.filter((q) => missedSet.has(q.id)));
    const unseen = shuffle(qs.filter((q) => !missedSet.has(q.id) && !seenSet.has(q.id)));
    const seen = shuffle(qs.filter((q) => !missedSet.has(q.id) && seenSet.has(q.id)));
    return [...dueMissed, ...unseen, ...seen];
  };

  const byDomain = new Map<string, Question[]>();
  for (const domain of track.domains) {
    const qs = track.questions.filter((q) => q.domainId === domain.id);
    byDomain.set(domain.id, prioritizePool(qs));
  }

  // Slightly boost quota weight (+15% relative) on active weak domains if adaptive mode has weak domains
  const nonEmptyDomains = track.domains
    .map((d) => {
      const pool = byDomain.get(d.id) ?? [];
      const unseenCount = pool.filter((q) => !seenSet.has(q.id)).length;
      const missedCount = pool.filter((q) => missedSet.has(q.id)).length;
      return {
        domain: d,
        pool,
        unseenCount,
        missedCount,
        isWeak: weakSet.has(d.id),
        effWeight: weakSet.has(d.id) ? d.weightPct * 1.15 : d.weightPct,
      };
    })
    .filter((entry) => entry.pool.length > 0);

  const totalWeight =
    nonEmptyDomains.reduce((sum, d) => sum + d.effWeight, 0) || 100;
  const selected: Question[] = [];
  const selectedIds = new Set<string>();

  // Order domains so those with due missed items, unseen items, or weak status are never starved
  const orderedDomains = [...nonEmptyDomains].sort((a, b) => {
    const aHasFresh = a.missedCount > 0 || a.unseenCount > 0 ? 1 : 0;
    const bHasFresh = b.missedCount > 0 || b.unseenCount > 0 ? 1 : 0;
    if (bHasFresh !== aHasFresh) return bHasFresh - aHasFresh;
    if (b.isWeak !== a.isWeak) return Number(b.isWeak) - Number(a.isWeak);
    return b.effWeight - a.effWeight;
  });

  // Compute proportional quotas via largest-remainder so later domains are never starved
  const quotaMap = new Map<string, number>();
  if (count <= orderedDomains.length) {
    for (let i = 0; i < count; i++) {
      quotaMap.set(orderedDomains[i].domain.id, 1);
    }
  } else {
    let assigned = 0;
    const remainders: Array<{ id: string; rem: number; fresh: number }> = [];
    for (const entry of orderedDomains) {
      const exact = (entry.effWeight / totalWeight) * count;
      const base = Math.min(entry.pool.length, Math.max(1, Math.floor(exact)));
      quotaMap.set(entry.domain.id, base);
      assigned += base;
      remainders.push({
        id: entry.domain.id,
        rem: exact - Math.floor(exact),
        fresh: entry.missedCount + entry.unseenCount,
      });
    }
    // Trim if min-1 caused overshoot
    if (assigned > count) {
      for (const entry of [...orderedDomains].reverse()) {
        if (assigned <= count) break;
        const cur = quotaMap.get(entry.domain.id) ?? 0;
        if (cur > 1) {
          quotaMap.set(entry.domain.id, cur - 1);
          assigned -= 1;
        }
      }
    }
    // Distribute remaining slots by largest remainder (breaking ties by fresh items)
    remainders.sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : b.fresh - a.fresh));
    for (const r of remainders) {
      if (assigned >= count) break;
      const entry = orderedDomains.find((e) => e.domain.id === r.id);
      const cur = quotaMap.get(r.id) ?? 0;
      if (entry && cur < entry.pool.length) {
        quotaMap.set(r.id, cur + 1);
        assigned += 1;
      }
    }
  }

  // First pass: draw up to each domain's quota from its prioritized pool
  for (const entry of orderedDomains) {
    const quota = quotaMap.get(entry.domain.id) ?? 0;
    for (let i = 0; i < Math.min(quota, entry.pool.length); i++) {
      if (selected.length < count) {
        selected.push(entry.pool[i]);
        selectedIds.add(entry.pool[i].id);
      }
    }
  }

  // Second pass: fill remaining slots from prioritized unused questions
  if (selected.length < count) {
    const remaining = prioritizePool(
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
 * Computes per-domain pacing averages and flags domains exceeding target exam pace by > 25% as Time Sinks.
 */
export function computeDomainPacing(
  track: ExamTrack,
  questions: Question[],
  timeSpentByQuestion: Record<string, number> | undefined
): {
  targetSecondsPerItem: number;
  domains: Array<{
    domainId: string;
    domainCode: string;
    domainName: string;
    avgSeconds: number;
    totalSeconds: number;
    itemCount: number;
    isTimeSink: boolean;
  }>;
  slowestQuestion: { question: Question; seconds: number } | null;
} {
  const targetSecondsPerItem = Math.max(
    45,
    Math.round(
      (track.officialDurationMinutes * 60) /
        Math.max(1, track.officialQuestionCount)
    )
  );

  if (!timeSpentByQuestion || Object.keys(timeSpentByQuestion).length === 0) {
    return { targetSecondsPerItem, domains: [], slowestQuestion: null };
  }

  const byDomain = new Map<string, { total: number; count: number }>();
  let slowestQuestion: { question: Question; seconds: number } | null = null;

  for (const q of questions) {
    const sec = Math.max(0, Math.round(timeSpentByQuestion[q.id] ?? 0));
    if (sec <= 0) continue;
    const cur = byDomain.get(q.domainId) ?? { total: 0, count: 0 };
    cur.total += sec;
    cur.count += 1;
    byDomain.set(q.domainId, cur);

    if (!slowestQuestion || sec > slowestQuestion.seconds) {
      slowestQuestion = { question: q, seconds: sec };
    }
  }

  const domains = track.domains
    .map((d) => {
      const bucket = byDomain.get(d.id);
      if (!bucket || bucket.count === 0) return null;
      const avgSeconds = Math.round(bucket.total / bucket.count);
      return {
        domainId: d.id,
        domainCode: d.code,
        domainName: d.name,
        avgSeconds,
        totalSeconds: bucket.total,
        itemCount: bucket.count,
        isTimeSink: avgSeconds > targetSecondsPerItem * 1.25,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.avgSeconds - a.avgSeconds);

  return { targetSecondsPerItem, domains, slowestQuestion };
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
