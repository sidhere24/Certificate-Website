import { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { CoachDiagnosis, LookalikeScenario, Question } from '../types';

interface MistakeCoachPanelProps {
  examCode: string;
  domainName: string;
  question: Question;
  userIndices?: number[];
}

export function MistakeCoachPanel({
  examCode,
  domainName,
  question,
  userIndices = [],
}: MistakeCoachPanelProps) {
  const [diagnosis, setDiagnosis] = useState<CoachDiagnosis | null>(null);
  const [loadingDiagnosis, setLoadingDiagnosis] = useState(false);

  const [lookalike, setLookalike] = useState<LookalikeScenario | null>(null);
  const [loadingLookalike, setLoadingLookalike] = useState(false);
  const [lookalikePicked, setLookalikePicked] = useState<number | null>(null);
  const [lookalikeChecked, setLookalikeChecked] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDiagnose = async () => {
    setErrorMsg(null);
    setLoadingDiagnosis(true);
    try {
      const res = await fetch('/api/coach/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examCode,
          domainName,
          prompt: question.prompt,
          options: question.options,
          correctIndices: question.correctIndices,
          userIndices,
          explanation: question.explanation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setDiagnosis(data.diagnosis as CoachDiagnosis);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to diagnose mistake.');
    } finally {
      setLoadingDiagnosis(false);
    }
  };

  const handleGenerateLookalike = async () => {
    setErrorMsg(null);
    setLoadingLookalike(true);
    setLookalikePicked(null);
    setLookalikeChecked(false);
    try {
      const res = await fetch('/api/coach/lookalike', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examCode,
          domainName,
          prompt: question.prompt,
          explanation: question.explanation,
          examTrap: question.examTrap,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setLookalike(data.scenario as LookalikeScenario);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate lookalike drill.'
      );
    } finally {
      setLoadingLookalike(false);
    }
  };

  return (
    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDiagnose}
          disabled={loadingDiagnosis}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-md hover:bg-blue-100/70 dark:hover:bg-blue-950/50 disabled:opacity-50 transition-colors"
        >
          {loadingDiagnosis ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{diagnosis ? 'Refresh Mistake Diagnosis' : 'Coach Me on This Miss'}</span>
        </button>

        <button
          type="button"
          onClick={handleGenerateLookalike}
          disabled={loadingLookalike}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          {loadingLookalike ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>{lookalike ? 'New Lookalike Scenario' : 'Practice Lookalike Scenario'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/20 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {diagnosis && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-2.5 text-xs">
          <div className="font-mono font-semibold text-blue-800 dark:text-blue-300">
            Targeted Mistake Diagnosis
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-700 dark:text-slate-300">
            <div className="space-y-0.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Why the Distractor Was Tempting
              </div>
              <p className="leading-relaxed">{diagnosis.whyWrongWasTempting}</p>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Decisive Vendor Rule
              </div>
              <p className="leading-relaxed">{diagnosis.decisiveRule}</p>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                10-Second Elimination Cue
              </div>
              <p className="leading-relaxed">{diagnosis.eliminationCheck}</p>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Memory Hook
              </div>
              <p className="leading-relaxed font-medium text-blue-900 dark:text-blue-200">
                {diagnosis.memoryHook}
              </p>
            </div>
          </div>
        </div>
      )}

      {lookalike && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
          <div className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
            Fresh Lookalike Drill · Same Blueprint Rule
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
            {lookalike.prompt}
          </p>
          <div className="space-y-2">
            {lookalike.options.map((opt, idx) => {
              const isRight = lookalike.correctIndices.includes(idx);
              const isPicked = lookalikePicked === idx;
              let cls =
                'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';
              if (lookalikeChecked) {
                if (isRight) {
                  cls =
                    'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100';
                } else if (isPicked) {
                  cls =
                    'border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-slate-900 dark:text-slate-100';
                }
              } else if (isPicked) {
                cls =
                  'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-white';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={lookalikeChecked}
                  onClick={() => setLookalikePicked(idx)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors space-y-1 ${cls}`}
                >
                  <div className="font-medium">
                    {String.fromCharCode(65 + idx)}. {opt}
                  </div>
                  {lookalikeChecked && lookalike.optionReasons[idx] && (
                    <div className="text-slate-600 dark:text-slate-400">
                      {lookalike.optionReasons[idx]}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {!lookalikeChecked ? (
            <button
              type="button"
              disabled={lookalikePicked === null}
              onClick={() => setLookalikeChecked(true)}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-md"
            >
              Check Lookalike Answer
            </button>
          ) : (
            <div className="text-xs space-y-1 pt-1">
              <div className="inline-flex items-center gap-1.5 font-semibold">
                {lookalikePicked !== null &&
                lookalike.correctIndices.includes(lookalikePicked) ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Rule mastered on a fresh scenario!
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-700 dark:text-rose-400">
                      Missed again — review the decisive rule below.
                    </span>
                  </>
                )}
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {lookalike.explanation}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
