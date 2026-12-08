import React, { useMemo, useState } from 'react';
import { METHOD_SPECS } from '../data/bridgeData';
import { MethodId } from '../types/bridge';

interface ComparisonMatrixProps {
  activeMethod: MethodId;
  onSelectMethod: (method: MethodId) => void;
}

type MatrixFilter = 'all' | 'two-way' | 'no-port';

export const ComparisonMatrix: React.FC<ComparisonMatrixProps> = ({
  activeMethod,
  onSelectMethod,
}) => {
  const [filter, setFilter] = useState<MatrixFilter>('all');
  const [query, setQuery] = useState('');

  const filteredSpecs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return METHOD_SPECS.filter((spec) => {
      if (filter === 'two-way' && spec.direction !== 'Two-way') return false;
      if (filter === 'no-port' && spec.openPort !== 'No') return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.transport.toLowerCase().includes(q) ||
        spec.bestFor.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Method Comparison Matrix
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Click any row to load that integration method into the workbench.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter methods or use cases…"
            aria-label="Filter comparison matrix"
            className="w-52 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100">
            {[
              { id: 'all', label: 'All (5)' },
              { id: 'two-way', label: 'Two-way' },
              { id: 'no-port', label: 'Zero Ports' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id as MatrixFilter)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="py-3 px-6 whitespace-nowrap">Method</th>
              <th className="py-3 px-4 whitespace-nowrap">Direction</th>
              <th className="py-3 px-4 whitespace-nowrap">Transport</th>
              <th className="py-3 px-4 whitespace-nowrap">Open Port</th>
              <th className="py-3 px-4 whitespace-nowrap">Setup</th>
              <th className="py-3 px-6">Best For</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredSpecs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 px-6 text-center text-xs text-slate-500">
                  No bridge methods match your current filter.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('all');
                      setQuery('');
                    }}
                    className="text-blue-600 hover:underline font-medium cursor-pointer"
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            ) : (
              filteredSpecs.map((spec) => {
                const isSelected = spec.id === activeMethod;
                return (
                  <tr
                    key={spec.id}
                    onClick={() => onSelectMethod(spec.id)}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 px-6 align-top whitespace-nowrap">
                      <span className="font-medium text-slate-900">
                        {spec.index}. {spec.shortName}
                      </span>
                      {spec.recommended && (
                        <span className="ml-2 text-xs text-blue-700 font-medium">
                          · Recommended
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-700 whitespace-nowrap">
                      {spec.direction}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs font-mono text-slate-700 whitespace-nowrap tabular-nums">
                      {spec.transport}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-700 whitespace-nowrap">
                      {spec.openPort}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-700 whitespace-nowrap">
                      {spec.setupEffort}
                    </td>
                    <td className="py-3.5 px-6 align-top text-xs text-slate-600 leading-relaxed min-w-[260px]">
                      {spec.bestFor}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
