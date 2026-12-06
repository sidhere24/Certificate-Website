import { useEffect, useMemo, useState } from 'react';
import { Check, Search, ShieldCheck } from 'lucide-react';
import type {
  CatalogCourseSummary,
  CorpusAuditReport,
  UserState,
  VendorId,
} from '../types';

interface CatalogViewProps {
  catalog: CatalogCourseSummary[];
  auditReport: CorpusAuditReport | null;
  activeExamId: string;
  userState: UserState;
  onSelectTrack: (examId: string) => void;
  onStartTrackMock: (examId: string) => void;
  onOpenAudit: () => void;
}

const TOP_VENDORS: Array<'All' | VendorId> = [
  'All',
  'Microsoft',
  'AWS',
  'Google Cloud',
  'CompTIA',
  'Cisco',
  'ISC2',
  'IITs',
  'College Board',
];

const FEATURED_ORDER = [
  'az-104',
  'aws-solutions-architect-associate',
  'security-plus',
  'cka',
  'gcp-ace',
  'ccna',
  'az-305',
  'sc-300',
  'aws-developer-associate',
  'cissp',
];

type SortOption = 'featured' | 'questions' | 'labs' | 'alpha';

export function CatalogView({
  catalog,
  auditReport,
  activeExamId,
  userState,
  onSelectTrack,
  onStartTrackMock,
  onOpenAudit,
}: CatalogViewProps) {
  const [vendorFilter, setVendorFilter] = useState<'All' | VendorId>('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [visibleCount, setVisibleCount] = useState(24);

  useEffect(() => {
    setVisibleCount(24);
  }, [vendorFilter, query, sortBy]);

  const allVendors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of catalog) {
      counts.set(c.vendor, (counts.get(c.vendor) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalog.filter((track) => {
      if (vendorFilter !== 'All' && track.vendor !== vendorFilter) return false;
      if (!q) return true;
      return (
        track.code.toLowerCase().includes(q) ||
        track.title.toLowerCase().includes(q) ||
        track.shortTitle.toLowerCase().includes(q) ||
        track.vendor.toLowerCase().includes(q) ||
        track.summary.toLowerCase().includes(q) ||
        track.domains.some((d) => d.name.toLowerCase().includes(q))
      );
    });

    const sorted = [...list];
    if (sortBy === 'featured') {
      sorted.sort((a, b) => {
        const ia = FEATURED_ORDER.indexOf(a.id);
        const ib = FEATURED_ORDER.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return (
          b.labCount * 25 +
          b.questionCount -
          (a.labCount * 25 + a.questionCount)
        );
      });
    } else if (sortBy === 'questions') {
      sorted.sort((a, b) => b.questionCount - a.questionCount);
    } else if (sortBy === 'labs') {
      sorted.sort(
        (a, b) => b.labCount - a.labCount || b.questionCount - a.questionCount
      );
    } else {
      sorted.sort((a, b) => a.code.localeCompare(b.code));
    }

    return sorted;
  }, [catalog, vendorFilter, query, sortBy]);

  const visibleCourses = filtered.slice(0, visibleCount);

  const getLatestVerdictLabel = (track: CatalogCourseSummary) => {
    const latest = userState.mockAttempts
      .filter((a) => a.examId === track.id)
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))[0];
    if (!latest) return 'Not tested yet';
    return `${latest.verdict.label} (${latest.verdict.reportedVendorScore})`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5">
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {catalog.length.toLocaleString()} verified tracks · {allVendors.length} vendors
            {auditReport
              ? ` · ${auditReport.totals.verifiedQuestions.toLocaleString()} verified questions`
              : ''}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Certification Blueprint Catalog
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Every course from the full library has been structurally verified, repaired for multi-select accuracy and domain weights, and paired with honest vendor pass-mark policies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Content Audit
              {auditReport
                ? ` (${auditReport.totals.verifiedQuestions.toLocaleString()} Qs)`
                : ''}
            </span>
          </button>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search AZ-104, AWS, SC-300, CKA..."
              aria-label="Search certification tracks"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
          </div>
        </div>
      </header>

      {/* Filter & Sort Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto"
          role="tablist"
          aria-label="Filter certifications by major vendor"
        >
          {TOP_VENDORS.map((vendor) => {
            const active = vendorFilter === vendor;
            return (
              <button
                key={vendor}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setVendorFilter(vendor)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {vendor}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Filter by any vendor"
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          >
            <option value="All">All {allVendors.length} Vendors ({catalog.length})</option>
            {allVendors.map(([vendor, count]) => (
              <option key={vendor} value={vendor}>
                {vendor} ({count})
              </option>
            ))}
          </select>

          <select
            aria-label="Sort certifications"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          >
            <option value="featured">Sort: Featured</option>
            <option value="questions">Sort: Most Questions</option>
            <option value="labs">Sort: Most CLI Labs</option>
            <option value="alpha">Sort: Code A–Z</option>
          </select>
        </div>
      </div>

      {/* Results Count Strip */}
      <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
        <span>
          Showing {visibleCourses.length} of {filtered.length} matching track
          {filtered.length === 1 ? '' : 's'}
          {vendorFilter !== 'All' ? ` in ${vendorFilter}` : ''}
        </span>
        {(query || vendorFilter !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setVendorFilter('All');
            }}
            className="font-sans font-medium text-blue-700 dark:text-blue-400 hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Catalog Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No certification tracks match &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setVendorFilter('All');
            }}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
          >
            Clear search filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {visibleCourses.map((track) => {
              const isActive = track.id === activeExamId;
              const displayedDomains = track.domains.slice(0, 4);
              const extraDomains = track.domains.length - displayedDomains.length;
              return (
                <article
                  key={track.id}
                  className={`rounded-xl border bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5 transition-colors ${
                    isActive
                      ? 'border-blue-600 dark:border-blue-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-2 font-mono min-w-0 truncate">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {track.vendor}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{track.level}</span>
                        <span aria-hidden="true">·</span>
                        <span>Verified {track.audit.qualityScore}/100</span>
                      </div>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                          <Check className="w-3.5 h-3.5" /> Active Track
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                        {track.code} — {track.shortTitle}
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                        {track.summary}
                      </p>
                    </div>

                    {/* Clean Tabular Exam Contract Row */}
                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Pass Mark</div>
                        <div className="mt-0.5 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums truncate">
                          {track.passMark.label}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Exam Contract</div>
                        <div className="mt-0.5 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {track.officialQuestionCount} Q · {track.officialDurationMinutes}m
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Retake Fee</div>
                        <div className="mt-0.5 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          ${track.retakeFeeUsd}
                        </div>
                      </div>
                    </div>

                    {/* Domain Weight Mini-Line */}
                    <div className="pt-2 space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Weighted Domains ({track.domains.length}) · Status:{' '}
                        {getLatestVerdictLabel(track)}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                        {displayedDomains.map((d) => (
                          <span key={d.id} className="font-mono tabular-nums">
                            {d.code} {d.name} ({d.weightPct}%)
                          </span>
                        ))}
                        {extraDomains > 0 && (
                          <span className="font-mono text-slate-400">
                            +{extraDomains} more
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {track.lessonCount} lessons · {track.questionCount.toLocaleString()} Qs
                      {track.labCount > 0
                        ? ` · ${track.labCount} lab${track.labCount === 1 ? '' : 's'}`
                        : ''}
                      {track.videoCount > 0 ? ` · ${track.videoCount} videos` : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectTrack(track.id)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                            : 'bg-blue-700 hover:bg-blue-800 text-white'
                        }`}
                      >
                        {isActive ? 'Open Dashboard' : `Set ${track.code} Active`}
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartTrackMock(track.id)}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Timed Mock
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {visibleCount < filtered.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 24)}
                className="px-5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Show More Courses ({filtered.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
