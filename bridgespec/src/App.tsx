import { useEffect, useMemo, useState } from 'react';
import { Check, Compass, Download } from 'lucide-react';
import {
  BROWSER_OPTIONS,
  IDE_OPTIONS,
  METHOD_SPECS,
  generateScaffolds,
  recommendMethod,
} from './data/bridgeData';
import { BridgeConfig, BrowserId, IdeId, MethodId } from './types/bridge';
import { FlowSimulator } from './components/FlowSimulator';
import { ConfigControls } from './components/ConfigControls';
import { ScaffoldViewer } from './components/ScaffoldViewer';
import { SecurityChecklist } from './components/SecurityChecklist';
import { ComparisonMatrix } from './components/ComparisonMatrix';

const STORAGE_CONFIG_KEY = 'bridgespec_config_v1';
const STORAGE_CHECKLIST_KEY = 'bridgespec_checklist_v1';

const DEFAULT_CONFIG: BridgeConfig = {
  method: 'websocket',
  ide: 'vscode',
  browser: 'chrome-muse',
  port: 49200,
  cdpPort: 9222,
  authToken: 'muse_dev_7f4a9c2e1b',
  nativeHostName: 'com.muse.ide_bridge',
  mcpTransport: 'stdio',
  sampleFilePath: '/Users/dev/app/src/components/PricingCard.tsx',
  sampleLine: 64,
};

export default function App() {
  const [config, setConfig] = useState<BridgeConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      if (saved) {
        return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_CONFIG;
  });

  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CHECKLIST_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // Ignore storage errors
    }
    return {};
  });

  const [advisorNeeds, setAdvisorNeeds] = useState({
    twoWaySync: true,
    aiAgentTools: false,
    noOpenPorts: false,
    deepCdpInspection: false,
  });

  const [exported, setExported] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHECKLIST_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore storage errors
    }
  }, [checkedIds]);

  const activeSpec = useMemo(
    () => METHOD_SPECS.find((m) => m.id === config.method) ?? METHOD_SPECS[0],
    [config.method]
  );

  const recommendation = useMemo(() => recommendMethod(advisorNeeds), [advisorNeeds]);

  const updateConfig = (patch: Partial<BridgeConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleChecklist = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetMethodChecklist = (ids: string[]) => {
    setCheckedIds((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        delete next[id];
      });
      return next;
    });
  };

  const handleExportBundle = () => {
    const scaffolds = generateScaffolds(config);
    const bundle = {
      generator: 'BridgeSpec',
      exportedAt: new Date().toISOString(),
      configuration: config,
      architecture: {
        method: activeSpec.name,
        direction: activeSpec.direction,
        transport: activeSpec.transport,
        bestFor: activeSpec.bestFor,
      },
      files: scaffolds.map((f) => ({
        filename: f.filename,
        role: f.role,
        language: f.language,
        content: f.content,
      })),
    };

    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bridgespec-${config.method}-${config.ide}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExported(true);
    window.setTimeout(() => setExported(false), 1800);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BridgeSpec
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#architecture"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#scaffolds"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Scaffolds
            </a>
            <a
              href="#checklist"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Checklist
            </a>
            <a
              href="#matrix"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Matrix
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleExportBundle}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exported ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Exported</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export Bundle</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-8 items-start">
        {/* Left Configuration Sidebar */}
        <aside className="space-y-6 lg:sticky lg:top-24">
          {/* Target IDE */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-semibold text-slate-800 mb-2.5">
              Target IDE
            </h2>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100">
              {IDE_OPTIONS.map((ide) => (
                <button
                  key={ide.id}
                  type="button"
                  onClick={() => updateConfig({ ide: ide.id as IdeId })}
                  className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.ide === ide.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ide.label}
                </button>
              ))}
            </div>
          </section>

          {/* Target Browser */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-semibold text-slate-800 mb-2.5">
              Browser Context
            </h2>
            <div className="space-y-1">
              {BROWSER_OPTIONS.map((b) => {
                const active = config.browser === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => updateConfig({ browser: b.id as BrowserId })}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-900 font-medium'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{b.label}</span>
                    <span className="text-slate-400 shrink-0 ml-2">{b.engine}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5 Connection Methods */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-semibold text-slate-800 mb-2.5">
              Connection Method
            </h2>
            <div className="space-y-1">
              {METHOD_SPECS.map((m) => {
                const active = config.method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateConfig({ method: m.id as MethodId })}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium truncate">
                        {m.index}. {m.shortName}
                      </span>
                      <span
                        className={`text-xs shrink-0 ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {m.direction}
                      </span>
                    </div>
                    {m.recommended && (
                      <span
                        className={`block mt-0.5 text-xs ${
                          active ? 'text-blue-300' : 'text-blue-700'
                        }`}
                      >
                        Recommended default
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Interactive Architecture Advisor */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-slate-800">
                Quick Method Advisor
              </h2>
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={advisorNeeds.twoWaySync}
                  onChange={(e) =>
                    setAdvisorNeeds((p) => ({ ...p, twoWaySync: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Real-time two-way sync</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={advisorNeeds.aiAgentTools}
                  onChange={(e) =>
                    setAdvisorNeeds((p) => ({ ...p, aiAgentTools: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>AI agent tool calling</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={advisorNeeds.noOpenPorts}
                  onChange={(e) =>
                    setAdvisorNeeds((p) => ({ ...p, noOpenPorts: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Forbid open localhost ports</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={advisorNeeds.deepCdpInspection}
                  onChange={(e) =>
                    setAdvisorNeeds((p) => ({
                      ...p,
                      deepCdpInspection: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Zero content scripts (CDP)</span>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-xs text-slate-600 leading-relaxed">
                {recommendation.reason}
              </p>
              {recommendation.method !== config.method && (
                <button
                  type="button"
                  onClick={() => updateConfig({ method: recommendation.method })}
                  className="w-full rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  Switch to{' '}
                  {METHOD_SPECS.find((m) => m.id === recommendation.method)?.shortName}
                </button>
              )}
            </div>
          </section>
        </aside>

        {/* Main Content Viewport */}
        <main className="space-y-10 min-w-0">
          {/* Active Method Header */}
          <section id="architecture" className="space-y-6 scroll-mt-24">
            <div className="pb-6 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Method {activeSpec.index}</span>
                <span aria-hidden="true">·</span>
                <span>{activeSpec.direction}</span>
                <span aria-hidden="true">·</span>
                <span>Setup effort: {activeSpec.setupEffort}</span>
                {activeSpec.recommended && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-700 font-medium">
                      Recommended for most cases
                    </span>
                  </>
                )}
              </div>

              <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {activeSpec.name}
              </h1>

              <p className="mt-3 text-base text-slate-600 max-w-3xl leading-relaxed">
                {activeSpec.summary}
              </p>

              <p className="mt-3 text-sm text-slate-700 max-w-3xl leading-relaxed">
                <span className="font-semibold text-slate-900">Best for: </span>
                {activeSpec.bestFor}
              </p>
            </div>

            <ConfigControls config={config} onChange={updateConfig} />

            <FlowSimulator spec={activeSpec} config={config} />
          </section>

          {/* Code Scaffolds */}
          <section id="scaffolds" className="scroll-mt-24">
            <ScaffoldViewer config={config} />
          </section>

          {/* Tradeoffs & Checklist */}
          <section id="checklist" className="scroll-mt-24">
            <SecurityChecklist
              spec={activeSpec}
              checkedIds={checkedIds}
              onToggle={handleToggleChecklist}
              onResetMethod={handleResetMethodChecklist}
            />
          </section>

          {/* 5-Method Matrix */}
          <section id="matrix" className="scroll-mt-24">
            <ComparisonMatrix
              activeMethod={config.method}
              onSelectMethod={(method) => {
                updateConfig({ method });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </section>
        </main>
      </div>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1440px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            BridgeSpec · Browser-to-IDE Integration Reference &amp; Scaffold Workbench
          </span>
          <span>
            Supports Chrome (Muse), Chromium, Firefox · VS Code, Cursor, JetBrains
          </span>
        </div>
      </footer>
    </div>
  );
}
