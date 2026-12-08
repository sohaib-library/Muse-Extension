import React from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { MethodSpec } from '../types/bridge';

interface SecurityChecklistProps {
  spec: MethodSpec;
  checkedIds: Record<string, boolean>;
  onToggle: (id: string) => void;
  onResetMethod: (ids: string[]) => void;
}

export const SecurityChecklist: React.FC<SecurityChecklistProps> = ({
  spec,
  checkedIds,
  onToggle,
  onResetMethod,
}) => {
  const completedCount = spec.checklist.filter((item) => Boolean(checkedIds[item.id])).length;
  const totalCount = spec.checklist.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Tradeoffs Column */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Engineering Tradeoffs
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Operational strengths and constraints for {spec.shortName}.
          </p>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-slate-800">
            Where it excels
          </h4>
          <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
            {spec.tradeoffs.strengths.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1 w-1 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <h4 className="text-xs font-semibold text-slate-800">
            Constraints to design around
          </h4>
          <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
            {spec.tradeoffs.constraints.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1 w-1 rounded-full bg-amber-600 shrink-0" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Interactive Hardening Checklist */}
      <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Implementation & Security Checklist
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Progress is saved locally in your browser while you implement this transport.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-medium text-slate-700 tabular-nums">
              {completedCount} of {totalCount} verified
            </span>
            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => onResetMethod(spec.checklist.map((c) => c.id))}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {spec.checklist.map((item) => {
            const isChecked = Boolean(checkedIds[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggle(item.id)}
                className="w-full py-3.5 flex items-start gap-3 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded-md"
              >
                <span className="mt-0.5 text-slate-400 group-hover:text-blue-600 transition-colors shrink-0">
                  {isChecked ? (
                    <CheckSquare className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  ) : (
                    <Square className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <span className="flex-1 min-w-0">
                  <span
                    className={`block text-sm font-medium transition-colors ${
                      isChecked ? 'text-slate-400 line-through' : 'text-slate-900'
                    }`}
                  >
                    {item.title}
                    {item.critical && !isChecked && (
                      <span className="ml-2 text-xs font-normal text-amber-700">
                        · Required for safety
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 leading-relaxed">
                    {item.detail}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
