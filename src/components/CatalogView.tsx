import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { EXAM_CATALOG } from '../data/catalog';
import type { ExamTrack, UserState, VendorId } from '../types';

interface CatalogViewProps {
  activeExamId: string;
  userState: UserState;
  onSelectTrack: (examId: string) => void;
  onStartTrackMock: (examId: string) => void;
}

const VENDORS: Array<'All' | VendorId> = [
  'All',
  'Microsoft',
  'AWS',
  'CompTIA',
  'Google Cloud',
  'CNCF',
  'Cisco',
];

export function CatalogView({
  activeExamId,
  userState,
  onSelectTrack,
  onStartTrackMock,
}: CatalogViewProps) {
  const [vendorFilter, setVendorFilter] = useState<'All' | VendorId>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXAM_CATALOG.filter((track) => {
      if (vendorFilter !== 'All' && track.vendor !== vendorFilter) return false;
      if (!q) return true;
      return (
        track.code.toLowerCase().includes(q) ||
        track.title.toLowerCase().includes(q) ||
        track.vendor.toLowerCase().includes(q) ||
        track.summary.toLowerCase().includes(q) ||
        track.domains.some((d) => d.name.toLowerCase().includes(q))
      );
    });
  }, [vendorFilter, query]);

  const getLatestVerdictLabel = (track: ExamTrack) => {
    const latest = userState.mockAttempts
      .filter((a) => a.examId === track.id)
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))[0];
    if (!latest) return 'Not tested yet';
    return `${latest.verdict.label} (${latest.verdict.reportedVendorScore})`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Certification Blueprint Catalog
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Original scenario banks written directly from published vendor skills outlines — never leaked dumps. Every track declares its exact pass-mark policy honestly.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search AZ-104, AWS, Security+, CKA..."
            aria-label="Search certification tracks"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
          />
        </div>
      </header>

      {/* Interactive Segmented Vendor Filter Bar */}
      <div
        className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto"
        role="tablist"
        aria-label="Filter certifications by vendor"
      >
        {VENDORS.map((vendor) => {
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((track) => {
            const isActive = track.id === activeExamId;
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
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {track.vendor}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{track.level}</span>
                      <span aria-hidden="true">·</span>
                      <span>{track.blueprintDate}</span>
                    </div>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
                        <Check className="w-3.5 h-3.5" /> Active Track
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                      {track.code} — {track.shortTitle}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {track.summary}
                    </p>
                  </div>

                  {/* Clean Tabular Exam Contract Row */}
                  <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Pass Mark</div>
                      <div className="mt-0.5 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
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
                      Weighted Domains ({track.domains.length}) · Status: {getLatestVerdictLabel(track)}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {track.domains.map((d) => (
                        <span key={d.id} className="font-mono tabular-nums">
                          {d.code} {d.name} ({d.weightPct}%)
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {track.lessons.length} lessons · {track.questions.length} scenarios · {track.labs.length} CLI lab{track.labs.length === 1 ? '' : 's'}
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
      )}
    </div>
  );
}
