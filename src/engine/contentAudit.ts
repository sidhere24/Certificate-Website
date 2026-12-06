import type { ExamDomain, PassMarkPolicy, Question } from '../types';

export interface RawSeedQuestion {
  prompt?: string;
  question?: string;
  options?: string[];
  correct?: number | number[];
  difficulty?: number;
  explanation?: string;
  optionReasons?: string[];
  source?: string;
  examTrap?: string;
}

export interface RawContractLogistics {
  items?: number;
  minutes?: number;
  passMark?: number | null;
  scale?: number | null;
  itemTypes?: string[];
}

export interface QuestionRepairResult {
  question: Question | null;
  quarantineReason?: 'duplicate_options' | 'invalid_options' | 'invalid_correct';
  repairs: {
    multiSelectRepaired: boolean;
    contradictoryReasonsRepaired: boolean;
    explanationBackfilled: boolean;
    optionReasonsCompleted: boolean;
    textArtifactsCleaned: number;
  };
}

/**
 * Replaces leaked literal "\n" sequences and placeholder artifacts cleanly.
 */
export function cleanProseText(input: string): { text: string; cleanedCount: number } {
  let text = String(input ?? '');
  let cleanedCount = 0;

  if (/\\n/.test(text)) {
    text = text.replace(/\\n/g, '\n');
    cleanedCount += 1;
  }

  // Strip stray placeholder markers without deleting valid technical sentences
  if (/\b(TODO|TBD|PLACEHOLDER)\b:?/i.test(text)) {
    text = text.replace(/\b(TODO|TBD|PLACEHOLDER)\b:?\s*/gi, '');
    cleanedCount += 1;
  }

  return { text: text.trim(), cleanedCount };
}

/**
 * Extracts a numeric domain weight from strings like "(20-25%)" or "24%" or "(15%)".
 */
export function parseWeightFromText(text: string): number | null {
  const rangeMatch = text.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*%/);
  if (rangeMatch) {
    const low = Number(rangeMatch[1]);
    const high = Number(rangeMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return Math.round((low + high) / 2);
    }
  }
  const singleMatch = text.match(/(\d+(?:\.\d+)?)\s*%/);
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 100) {
      return Math.round(val);
    }
  }
  return null;
}

/**
 * Normalizes a list of domain weights so they are positive integers summing to 100.
 */
export function normalizeDomainWeights(domains: ExamDomain[]): ExamDomain[] {
  if (domains.length === 0) return [];
  const rawSum = domains.reduce((s, d) => s + (d.weightPct > 0 ? d.weightPct : 0), 0);

  if (rawSum === 0) {
    const base = Math.floor(100 / domains.length);
    let rem = 100 - base * domains.length;
    return domains.map((d) => ({
      ...d,
      weightPct: base + (rem-- > 0 ? 1 : 0),
    }));
  }

  const scaled = domains.map((d) => ({
    ...d,
    weightPct: Math.max(1, Math.round(((d.weightPct > 0 ? d.weightPct : 10) / rawSum) * 100)),
  }));

  const currentSum = scaled.reduce((s, d) => s + d.weightPct, 0);
  const diff = 100 - currentSum;
  if (diff !== 0) {
    // Apply rounding remainder to the largest-weight domain
    let maxIdx = 0;
    for (let i = 1; i < scaled.length; i++) {
      if (scaled[i].weightPct > scaled[maxIdx].weightPct) maxIdx = i;
    }
    scaled[maxIdx] = {
      ...scaled[maxIdx],
      weightPct: Math.max(1, scaled[maxIdx].weightPct + diff),
    };
  }
  return scaled;
}

/**
 * Detects whether a module is an overflow question-bank container like "Depth (Part 2)".
 */
export function isOverflowDepthModule(title: string): boolean {
  return /\bdepth\s*\(part\s*\d+\)/i.test(title) || /\bextra\s+practice\b/i.test(title);
}

/**
 * Detects whether a lesson is a stub question container with negligible teaching prose.
 */
export function isStubLessonProse(content: string): boolean {
  return String(content ?? '').trim().length < 220;
}

/**
 * Maps a stub/overflow item onto the closest official blueprint domain by token overlap.
 */
export function matchBestDomainId(text: string, domains: ExamDomain[]): string {
  if (domains.length === 0) return 'd1';
  const tokens = new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3)
  );

  let bestId = domains[0].id;
  let bestScore = -1;

  for (const domain of domains) {
    const domainText = `${domain.name} ${domain.summary}`.toLowerCase();
    const domainTokens = domainText
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3);

    let score = 0;
    for (const dt of domainTokens) {
      if (tokens.has(dt)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = domain.id;
    }
  }
  return bestId;
}

/**
 * Maps vendor + contract logistics to CertForge's honest PassMarkPolicy.
 */
export function buildHonestPassMarkPolicy(
  vendor: string,
  logistics?: RawContractLogistics
): PassMarkPolicy {
  const raw = Number(logistics?.passMark);
  const scale = Number(logistics?.scale);
  const items = Number(logistics?.items);
  const v = vendor.trim();

  if (
    Number.isFinite(scale) &&
    scale > 0 &&
    Number.isFinite(items) &&
    scale === items &&
    Number.isFinite(raw) &&
    raw > 0
  ) {
    const pct = Math.round((raw / scale) * 100);
    return {
      kind: 'percent',
      publishedValue: pct,
      referencePct: pct,
      label: `${raw} / ${scale} (${pct}%)`,
      explanation: `${v} scores this exam out of ${scale} marks with a published passing mark of ${raw} (${pct}%).`,
    };
  }

  if (Number.isFinite(scale) && scale === 1000 && Number.isFinite(raw) && raw > 0) {
    const pct = Math.round((raw / 1000) * 100);
    return {
      kind: 'scaled_1000',
      publishedValue: raw,
      referencePct: Math.max(55, Math.min(85, pct)),
      label: `${raw} / 1000 (scaled)`,
      explanation: `${v} publishes a ${raw}/1000 scaled passing mark. CertForge reports your scaled equivalent and measures domain readiness against a ${Math.max(55, Math.min(85, pct))}% weighted benchmark.`,
    };
  }

  if (Number.isFinite(scale) && scale === 900 && Number.isFinite(raw) && raw > 0) {
    return {
      kind: 'scaled_900',
      publishedValue: raw,
      referencePct: 70,
      label: `${raw} / 900 (scaled · 70% ref)`,
      explanation: `${v} publishes ${raw}/900 on a non-linear scaled curve. Because ${raw}/900 is not a raw percentage, CertForge reports your 900-scale score and evaluates domain readiness against a 70% reference benchmark.`,
    };
  }

  if (
    Number.isFinite(raw) &&
    raw > 0 &&
    raw <= 100 &&
    (!Number.isFinite(scale) || scale === 100 || scale === 0)
  ) {
    return {
      kind: 'percent',
      publishedValue: raw,
      referencePct: raw,
      label: `${raw}% (published)`,
      explanation: `${v} publishes a ${raw}% passing threshold. CertForge measures domain readiness directly against ${raw}%.`,
    };
  }

  if (Number.isFinite(scale) && scale > 100 && Number.isFinite(raw) && raw > 0) {
    return {
      kind: 'scaled_1000',
      publishedValue: raw,
      referencePct: 70,
      label: `${raw} / ${scale} (scaled · 70% ref)`,
      explanation: `${v} scores this exam on a ${scale}-point scale with pass mark ${raw}. Because scaled scores are non-linear, CertForge evaluates domain mastery against a 70% reference benchmark.`,
    };
  }

  return {
    kind: 'unpublished',
    publishedValue: null,
    referencePct: 70,
    label: 'Unpublished (70% reference)',
    explanation: `${v || 'This vendor'} does not publish an official numerical passing score for this exam. CertForge states this plainly and evaluates readiness against a 70% reference benchmark.`,
  };
}

/**
 * Verifies and repairs a single raw seed question from the repository.
 * Fixes:
 * 1. Broken multi-select questions flattened to a single `correct` index while
 *    `optionReasons` clearly verifies 2+ `Correct:` options.
 * 2. Contradictory `optionReasons` prefixes ("Wrong:" on correct / "Correct:" on distractor).
 * 3. Missing or too-short explanations backfilled from verified `Correct:` rationales.
 * 4. Missing/mismatched `optionReasons` arrays.
 * 5. Escaped literal `\n` / placeholder strings.
 * 6. Quarantines questions with duplicate answer option text or invalid indices.
 */
export function verifyAndRepairQuestion(
  raw: RawSeedQuestion,
  ctx: { id: string; examId: string; domainId: string }
): QuestionRepairResult {
  const repairs = {
    multiSelectRepaired: false,
    contradictoryReasonsRepaired: false,
    explanationBackfilled: false,
    optionReasonsCompleted: false,
    textArtifactsCleaned: 0,
  };

  const promptClean = cleanProseText(raw.prompt ?? raw.question ?? '');
  repairs.textArtifactsCleaned += promptClean.cleanedCount;
  const prompt = promptClean.text;

  if (!prompt || !Array.isArray(raw.options) || raw.options.length < 2) {
    return { question: null, quarantineReason: 'invalid_options', repairs };
  }

  const options = raw.options.map((o) => {
    const cleaned = cleanProseText(String(o ?? ''));
    repairs.textArtifactsCleaned += cleaned.cleanedCount;
    return cleaned.text;
  });

  // Check duplicate options
  const normOpts = new Set(options.map((o) => o.toLowerCase()));
  if (normOpts.size < options.length || options.some((o) => o.length === 0)) {
    return { question: null, quarantineReason: 'duplicate_options', repairs };
  }

  let correctIndices: number[] = Array.isArray(raw.correct)
    ? raw.correct.filter((n) => typeof n === 'number')
    : typeof raw.correct === 'number'
    ? [raw.correct]
    : [];

  if (
    correctIndices.length === 0 ||
    correctIndices.some((idx) => idx < 0 || idx >= options.length)
  ) {
    return { question: null, quarantineReason: 'invalid_correct', repairs };
  }

  const rawReasons = Array.isArray(raw.optionReasons)
    ? raw.optionReasons.map((r) => {
        const c = cleanProseText(String(r ?? ''));
        repairs.textArtifactsCleaned += c.cleanedCount;
        return c.text;
      })
    : null;

  // Detect broken multi-select items: prompt asks for TWO/THREE + optionReasons marks 2+ as "Correct:"
  const asksMulti =
    /\b(select|choose|pick|identify|which)\s+(two|three|2|3)\b/i.test(prompt) ||
    /\(select\s+(two|three|2|3)\.?/i.test(prompt);

  if (rawReasons && rawReasons.length === options.length) {
    const reasonCorrectIndices: number[] = [];
    rawReasons.forEach((r, idx) => {
      if (/^correct\b/i.test(r)) reasonCorrectIndices.push(idx);
    });

    if (
      asksMulti &&
      correctIndices.length === 1 &&
      reasonCorrectIndices.length >= 2 &&
      reasonCorrectIndices.length <= 3
    ) {
      correctIndices = reasonCorrectIndices;
      repairs.multiSelectRepaired = true;
    }
  }

  correctIndices = Array.from(new Set(correctIndices)).sort((a, b) => a - b);
  const multiSelect = correctIndices.length > 1;

  // Clean explanation and backfill if missing/short
  const explClean = cleanProseText(raw.explanation ?? '');
  repairs.textArtifactsCleaned += explClean.cleanedCount;
  let explanation = explClean.text;

  if (explanation.length < 20) {
    if (rawReasons && rawReasons.length === options.length) {
      const rightReasons = correctIndices
        .map((i) => rawReasons[i]?.replace(/^correct:\s*/i, '').trim())
        .filter(Boolean);
      if (rightReasons.length > 0) {
        explanation = rightReasons.join(' ');
        repairs.explanationBackfilled = true;
      }
    }
    if (explanation.length < 20) {
      const correctLabels = correctIndices.map((i) => options[i]).join('; ');
      explanation = `The verified answer is "${correctLabels}", which best satisfies all constraints in the scenario.`;
      repairs.explanationBackfilled = true;
    }
  }

  // Verify / repair optionReasons alignment
  let optionReasons: string[];
  if (!rawReasons || rawReasons.length !== options.length || rawReasons.some((r) => !r)) {
    repairs.optionReasonsCompleted = true;
    optionReasons = options.map((_, idx) =>
      correctIndices.includes(idx)
        ? `Correct: ${explanation}`
        : 'Wrong: This option does not satisfy the scenario requirements as completely as the verified answer.'
    );
  } else {
    optionReasons = rawReasons.map((reason, idx) => {
      const isRight = correctIndices.includes(idx);
      if (isRight && /^(wrong|incorrect)\b/i.test(reason)) {
        repairs.contradictoryReasonsRepaired = true;
        return `Correct: ${explanation}`;
      }
      if (!isRight && /^correct\b/i.test(reason)) {
        repairs.contradictoryReasonsRepaired = true;
        const stripped = reason.replace(/^correct:\s*/i, '').trim();
        return stripped
          ? `Wrong: Does not fulfill the primary constraint here (${stripped.slice(0, 140)}).`
          : 'Wrong: This distractor does not satisfy the primary constraint in the scenario.';
      }
      return reason;
    });
  }

  const rawDifficulty = Number(raw.difficulty);
  const difficulty: 1 | 2 | 3 =
    rawDifficulty === 3 ? 3 : rawDifficulty === 2 ? 2 : 1;

  const docUrl =
    typeof raw.source === 'string' && /^https?:\/\//i.test(raw.source)
      ? raw.source
      : '';
  let docLabel = 'Official Vendor Documentation';
  if (docUrl) {
    try {
      const u = new URL(docUrl);
      docLabel = u.hostname.replace(/^www\./, '');
    } catch {
      docLabel = 'Official Documentation';
    }
  }

  const examTrap =
    cleanProseText(raw.examTrap ?? '').text ||
    (multiSelect
      ? `Multiple-response item: you must select all ${correctIndices.length} verified options — vendors award zero partial credit.`
      : 'Check every constraint in the scenario carefully before eliminating plausible-sounding distractors.');

  return {
    question: {
      id: ctx.id,
      examId: ctx.examId,
      domainId: ctx.domainId,
      prompt,
      options,
      correctIndices,
      multiSelect,
      difficulty,
      explanation,
      optionReasons,
      examTrap,
      docLabel,
      docUrl,
    },
    repairs,
  };
}
