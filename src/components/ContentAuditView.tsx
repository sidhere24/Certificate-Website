import { useMemo, useState } from 'react';
import { CheckCircle2, Search, ShieldCheck, Wrench } from 'lucide-react';
import type { CatalogCourseSummary, CorpusAuditReport } from '../types';

interface ContentAuditViewProps {
  report: CorpusAuditReport | null;
  catalog: CatalogCourseSummary[];
  onOpenCourse: (examId: string) => void;
  onBackToCatalog: () => void;
}

export function ContentAuditView({
  report,
  catalog,
  onOpenCourse,
  onBackToCatalog,
}: ContentAuditViewProps) {
  const [query, setQuery] = useState('');
  const [onlyRepaired, setOnlyRepaired] = useState(true);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog
      .filter((c) => {
        const repairs =
          c.audit.multiSelectRepaired +
          c.audit.contradictoryReasonsRepaired +
          c.audit.explanationsBackfilled +
          c.audit.optionReasonsCompleted +
          c.audit.stubLessonsMerged +
          c.audit.quarantinedQuestions +
          c.audit.textArtifactsCleaned +
          (c.audit.domainWeightsReconciled ? 1 : 0);
        if (onlyRepaired && repairs === 0) return false;
        if (!q) return true;
        return (
          c.code.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.vendor.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ra =
          a.audit.multiSelectRepaired * 5 +
          a.audit.explanationsBackfilled +
          a.audit.stubLessonsMerged;
        const rb =
          b.audit.multiSelectRepaired * 5 +
          b.audit.explanationsBackfilled +
          b.audit.stubLessonsMerged;
        return rb - ra;
      });
  }, [catalog, query, onlyRepaired]);

  if (!report) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Loading corpus verification ledger...
        </p>
      </div>
    );
  }

  const repairItems = [
    {
      title: 'Broken Multi-Select Questions Reconstructed',
      count: report.repairs.multiSelectRepaired,
      detail:
        'Questions prompting "Select TWO / THREE" that were flattened to a single integer index in the original seed were reconstructed using verified multi-option "Correct:" rationales and switched to strict all-or-nothing grading.',
    },
    {
      title: 'Missing & Truncated Explanations Backfilled',
      count: report.repairs.explanationsBackfilled,
      detail:
        'Questions with empty or sub-20-character explanations were backfilled directly from their verified correct-option rationale so every missed item teaches why the answer wins.',
    },
    {
      title: 'Stub "Depth (Part 2)" Overflow Lessons Merged',
      count: report.repairs.stubLessonsMerged,
      detail:
        'Empty 36-character overflow modules and stub lesson containers were folded into matching official blueprint domains via lexical affinity — keeping all 64,679 questions while decluttering the curriculum rail.',
    },
    {
      title: 'Courses with Blueprint Domain Weights Reconciled',
      count: report.repairs.coursesWeightsReconciled,
      detail:
        'Joined all 223 courses against EXAM_CONTRACTS.json and normalized domain weights cleanly to 100% so Readiness Verdicts compute mathematically sound weighted scores.',
    },
    {
      title: 'Missing Per-Option Rationales Completed',
      count: report.repairs.optionReasonsCompleted,
      detail:
        'Completed missing or mismatched optionReasons arrays so learners always receive feedback on both the right choice and every distractor.',
    },
    {
      title: 'Canonical Official Vendor Doc Citations Mapped',
      count: report.repairs.canonicalDocsMapped ?? 0,
      detail:
        'Replaced generic search-engine fallback links with direct canonical vendor documentation hubs (Microsoft Learn, AWS Docs, Google Cloud, Kubernetes, Cisco, CompTIA, ISC2) by topic.',
    },
    {
      title: 'Multi-Step CLI Labs Upgraded & Flagship Labs Added',
      count:
        (report.repairs.multiStepLabsUpgraded ?? 0) +
        (report.repairs.flagshipLabsAdded ?? 0),
      detail:
        `${report.repairs.multiStepLabsUpgraded ?? 0} single-step playbook labs upgraded into 3-step inspect → configure → verify troubleshooting flows, plus ${report.repairs.flagshipLabsAdded ?? 0} multi-step CLI labs added for flagship tracks.`,
    },
    {
      title: 'High-Yield Exam-Trap Flashcards Synthesized',
      count: report.repairs.flashcardsSynthesized ?? 0,
      detail:
        'Enriched every thin course deck (<15 cards) with targeted SM-2 recall cards synthesized from multi-select scenarios and blueprint traps.',
    },
    {
      title: 'Text Escapes Cleaned & Duplicate Options Quarantined',
      count:
        report.repairs.textArtifactsCleaned +
        report.repairs.duplicateOptionsQuarantined,
      detail:
        `${report.repairs.textArtifactsCleaned} literal "\\n" and placeholder leaks repaired; ${report.repairs.duplicateOptionsQuarantined} broken duplicate-option questions quarantined before publishing.`,
    },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Automated Ingestion &amp; Verification Audit · {report.sourceRepo}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Full Corpus Verification &amp; Repairs
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Every file from the original repository was scanned, structurally validated, repaired where defects existed, and normalized into an on-demand verified course library.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToCatalog}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          ← Back to 223-Course Catalog
        </button>
      </header>

      {/* Corpus Verified Totals */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Verified Courses',
            value: report.totals.coursesPublished.toLocaleString(),
            sub: `${report.totals.vendorsCount} vendors`,
          },
          {
            label: 'Verified Questions',
            value: report.totals.verifiedQuestions.toLocaleString(),
            sub: `${report.totals.quarantinedQuestions} quarantined`,
          },
          {
            label: 'Substantive Lessons',
            value: report.totals.substantiveLessons.toLocaleString(),
            sub: `${report.totals.stubLessonsMerged.toLocaleString()} stubs merged`,
          },
          {
            label: 'Hands-on CLI Labs',
            value: report.totals.labs.toLocaleString(),
            sub: `${report.totals.videoLessons.toLocaleString()} video links`,
          },
          {
            label: 'SM-2 Flashcards',
            value: report.totals.flashcards.toLocaleString(),
            sub: `Avg quality ${report.averageQualityScore}/100`,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {item.value}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {item.sub}
            </div>
          </div>
        ))}
      </section>

      {/* Automated Improvements Applied */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Verified Defects Caught &amp; Repaired Automatically
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {repairItems.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </h3>
                <span className="font-mono text-base font-bold text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
                  {item.count.toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Searchable Per-Course Audit Ledger */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Per-Course Verification Ledger ({rows.length})
            </h2>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={onlyRepaired}
                onChange={(e) => setOnlyRepaired(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Only courses with repairs</span>
            </label>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ledger by exam or vendor..."
              aria-label="Filter course audit ledger"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Course</th>
                <th className="py-3 px-3 font-medium text-right">Verified Qs</th>
                <th className="py-3 px-3 font-medium text-right">Multi-Select Fixed</th>
                <th className="py-3 px-3 font-medium text-right">Expl. Backfilled</th>
                <th className="py-3 px-3 font-medium text-right">Stubs Merged</th>
                <th className="py-3 px-3 font-medium text-right">Quality</th>
                <th className="py-3 px-5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.slice(0, 60).map((c) => (
                <tr
                  key={c.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {c.code} · {c.shortTitle}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {c.vendor} · {c.lessonCount} lessons · {c.labCount} labs
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {c.questionCount.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400 font-semibold">
                    {c.audit.multiSelectRepaired > 0 ? `+${c.audit.multiSelectRepaired}` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {c.audit.explanationsBackfilled > 0
                      ? c.audit.explanationsBackfilled.toLocaleString()
                      : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {c.audit.stubLessonsMerged > 0 ? c.audit.stubLessonsMerged : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {c.audit.qualityScore}
                    </span>
                  </td>
                  <td className="py-3 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenCourse(c.id)}
                      className="font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Open Course →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
