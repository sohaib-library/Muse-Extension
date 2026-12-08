import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { BridgeConfig } from '../types/bridge';
import { generateScaffolds } from '../data/bridgeData';

interface ScaffoldViewerProps {
  config: BridgeConfig;
}

export const ScaffoldViewer: React.FC<ScaffoldViewerProps> = ({ config }) => {
  const files = useMemo(() => generateScaffolds(config), [config]);
  const [activeFileId, setActiveFileId] = useState<string>(files[0]?.id ?? '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!files.some((f) => f.id === activeFileId)) {
      setActiveFileId(files[0]?.id ?? '');
    }
  }, [files, activeFileId]);

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];
  const lineCount = activeFile ? activeFile.content.split('\n').length : 0;

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.filename.split('/').pop() || 'scaffold.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Generated Implementation Scaffolds
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Ready-to-wire starter code tailored to your selected browser, IDE, and parameters.
          </p>
        </div>

        {/* File Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 overflow-x-auto max-w-full">
          {files.map((file) => {
            const active = file.id === activeFile?.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setActiveFileId(file.id)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {file.filename}
              </button>
            );
          })}
        </div>
      </div>

      {activeFile && (
        <div className="bg-slate-950 text-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-800 bg-slate-900/60">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <span>{activeFile.role}</span>
              <span aria-hidden="true">·</span>
              <span>{activeFile.language}</span>
              <span aria-hidden="true">·</span>
              <span>{lineCount} lines</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy File</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="p-6 overflow-x-auto">
            <pre className="text-xs leading-relaxed font-mono text-slate-200">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
