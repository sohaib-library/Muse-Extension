import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  Globe,
  Layers,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
} from 'lucide-react';
import { BridgeConfig, FlowStep, MethodSpec, SimulationScenario } from '../types/bridge';
import { BROWSER_OPTIONS, IDE_OPTIONS } from '../data/bridgeData';

interface LoggedFrame {
  uid: string;
  timestamp: string;
  scenarioTitle: string;
  step: FlowStep;
}

interface FlowSimulatorProps {
  spec: MethodSpec;
  config: BridgeConfig;
}

function hydratePayload(
  payload: Record<string, unknown> | string,
  config: BridgeConfig
): Record<string, unknown> | string {
  const scheme =
    config.ide === 'vscode' ? 'vscode' : config.ide === 'cursor' ? 'cursor' : 'jetbrains';
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const replaced = raw
    .replaceAll('ws://127.0.0.1', `ws://127.0.0.1:${config.port}`)
    .replaceAll('9222', String(config.cdpPort))
    .replaceAll('vscode://', `${scheme}://`)
    .replaceAll('src/components/PricingCard.tsx', config.sampleFilePath)
    .replaceAll(':64:', `:${config.sampleLine}:`);
  try {
    return typeof payload === 'string' ? replaced : JSON.parse(replaced);
  } catch {
    return payload;
  }
}

export const FlowSimulator: React.FC<FlowSimulatorProps> = ({ spec, config }) => {
  const [frames, setFrames] = useState<LoggedFrame[]>([]);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [activeHop, setActiveHop] = useState<{
    from: 'browser' | 'bridge' | 'ide';
    to: 'browser' | 'bridge' | 'ide';
    label: string;
  } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const timersRef = useRef<number[]>([]);

  const browserMeta = useMemo(
    () => BROWSER_OPTIONS.find((b) => b.id === config.browser) ?? BROWSER_OPTIONS[0],
    [config.browser]
  );
  const ideMeta = useMemo(
    () => IDE_OPTIONS.find((i) => i.id === config.ide) ?? IDE_OPTIONS[0],
    [config.ide]
  );

  // Clear timers on unmount or method switch
  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, [spec.id]);

  useEffect(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setIsRunning(false);
    setActiveHop(null);
    // Pre-populate first scenario's opening frame so the inspector is immediately useful
    const initialScenario = spec.scenarios[0];
    if (initialScenario) {
      const now = new Date();
      const ts = now.toTimeString().slice(0, 8);
      const seeded: LoggedFrame[] = initialScenario.steps.map((step, idx) => ({
        uid: `${spec.id}-seed-${idx}`,
        timestamp: ts,
        scenarioTitle: initialScenario.title,
        step: {
          ...step,
          payload: hydratePayload(step.payload, config),
        },
      }));
      setFrames(seeded);
      setSelectedFrameId(seeded[0]?.uid ?? null);
    } else {
      setFrames([]);
      setSelectedFrameId(null);
    }
  }, [spec.id]);

  const runScenario = (scenario: SimulationScenario) => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setIsRunning(true);

    scenario.steps.forEach((step, idx) => {
      const delay = idx * 420;
      const timerId = window.setTimeout(() => {
        const now = new Date();
        const ts = now.toTimeString().slice(0, 8);
        const uid = `${scenario.id}-${Date.now()}-${idx}`;
        const hydratedStep: FlowStep = {
          ...step,
          payload: hydratePayload(step.payload, config),
        };

        setActiveHop({ from: step.from, to: step.to, label: step.label });
        setFrames((prev) => [{ uid, timestamp: ts, scenarioTitle: scenario.title, step: hydratedStep }, ...prev].slice(0, 18));
        setSelectedFrameId(uid);

        if (idx === scenario.steps.length - 1) {
          const endTimer = window.setTimeout(() => {
            setIsRunning(false);
            setActiveHop(null);
          }, 550);
          timersRef.current.push(endTimer);
        }
      }, delay);
      timersRef.current.push(timerId);
    });
  };

  const selectedFrame = useMemo(
    () => frames.find((f) => f.uid === selectedFrameId) ?? frames[0] ?? null,
    [frames, selectedFrameId]
  );

  const handleCopyPayload = async () => {
    if (!selectedFrame) return;
    const text =
      typeof selectedFrame.step.payload === 'string'
        ? selectedFrame.step.payload
        : JSON.stringify(selectedFrame.step.payload, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1600);
    } catch {
      // Clipboard blocked in some contexts; fail silently
    }
  };

  const bridgeTransportDisplay = useMemo(() => {
    switch (config.method) {
      case 'websocket':
        return `ws://127.0.0.1:${config.port}`;
      case 'mcp':
        return config.mcpTransport === 'stdio'
          ? 'JSON-RPC stdio + Local WS'
          : `http://127.0.0.1:${config.port}/mcp`;
      case 'native-messaging':
        return `${config.nativeHostName} (stdio)`;
      case 'cdp':
        return `ws://127.0.0.1:${config.cdpPort}/devtools`;
      case 'uri-scheme':
        return `${ideMeta.scheme}file/...`;
    }
  }, [config, ideMeta.scheme]);

  const isNodeActive = (node: 'browser' | 'bridge' | 'ide') =>
    activeHop?.from === node || activeHop?.to === node;

  return (
    <div className="space-y-6">
      {/* Architecture Topology Diagram */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Runtime Message Flow
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {activeHop
                ? activeHop.label
                : `Select a trigger below to trace packets between ${browserMeta.label} and ${ideMeta.label}.`}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>{spec.direction}</span>
            <span aria-hidden="true">·</span>
            <span>{bridgeTransportDisplay}</span>
          </div>
        </div>

        {/* 3-Node Visual Pipeline */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-3">
          {/* Browser Node */}
          <div
            className={`rounded-lg border p-4 transition-colors duration-150 ${
              isNodeActive('browser')
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-200 bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Browser</span>
              <Globe className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 truncate">
              {browserMeta.label}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 truncate">
              {spec.architectureNodes.browserLabel}
            </p>
          </div>

          {/* Connector 1 */}
          <div className="flex items-center justify-center py-1 md:px-1">
            {spec.direction === 'Two-way' ? (
              <ArrowLeftRight
                className={`h-4 w-4 transition-colors duration-150 ${
                  activeHop && (activeHop.from === 'browser' || activeHop.to === 'browser')
                    ? 'text-blue-600'
                    : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
            ) : (
              <ArrowRight
                className={`h-4 w-4 transition-colors duration-150 ${
                  activeHop?.from === 'browser' ? 'text-blue-600' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
            )}
          </div>

          {/* Bridge / Transport Node */}
          <div
            className={`rounded-lg border p-4 transition-colors duration-150 ${
              isNodeActive('bridge')
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-200 bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Bridge Layer</span>
              <Layers className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 truncate">
              {spec.shortName}
            </p>
            <p className="mt-0.5 text-xs font-mono text-slate-500 truncate tabular-nums">
              {bridgeTransportDisplay}
            </p>
          </div>

          {/* Connector 2 */}
          <div className="flex items-center justify-center py-1 md:px-1">
            {spec.direction === 'Two-way' ? (
              <ArrowLeftRight
                className={`h-4 w-4 transition-colors duration-150 ${
                  activeHop && (activeHop.from === 'ide' || activeHop.to === 'ide')
                    ? 'text-blue-600'
                    : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
            ) : (
              <ArrowRight
                className={`h-4 w-4 transition-colors duration-150 ${
                  activeHop?.to === 'ide' ? 'text-blue-600' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
            )}
          </div>

          {/* IDE Node */}
          <div
            className={`rounded-lg border p-4 transition-colors duration-150 ${
              isNodeActive('ide')
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-200 bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Target IDE</span>
              <Terminal className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 truncate">
              {ideMeta.label}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 truncate">
              {spec.architectureNodes.ideLabel}
            </p>
          </div>
        </div>

        {/* Trigger Scenarios */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <span className="text-xs font-medium text-slate-600">
              Simulate Message Scenario
            </span>
            {isRunning && (
              <span className="text-xs font-medium text-blue-700">
                Tracing protocol frames…
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {spec.scenarios.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                onClick={() => runScenario(scenario)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                <span>{scenario.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Wire Frame Log & Payload Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Captured Frames List */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <h4 className="text-sm font-semibold text-slate-900">
              Message Trace
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => spec.scenarios[0] && runScenario(spec.scenarios[0])}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Replay first scenario"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Replay</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFrames([]);
                  setSelectedFrameId(null);
                }}
                disabled={frames.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-red-700 disabled:opacity-40 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Clear trace"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {frames.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-medium text-slate-700">No frames captured yet</p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs">
                Trigger a scenario above to inspect the wire-format messages sent between browser and IDE.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {frames.map((frame) => {
                const isSelected = selectedFrame?.uid === frame.uid;
                return (
                  <button
                    key={frame.uid}
                    type="button"
                    onClick={() => setSelectedFrameId(frame.uid)}
                    className={`w-full text-left px-4 py-3 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-600 ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
                      <span className="truncate">
                        {frame.step.from} → {frame.step.to}
                      </span>
                      <span className="shrink-0">{frame.timestamp}</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-900 truncate">
                      {frame.step.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate font-mono">
                      {frame.step.channel}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: JSON / URI Wire Payload Inspector */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-400">
                {selectedFrame ? `${selectedFrame.scenarioTitle} · ${selectedFrame.step.channel}` : 'Wire Payload Inspector'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyPayload}
              disabled={!selectedFrame}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedPayload ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Payload</span>
                </>
              )}
            </button>
          </div>
          <div className="p-4 flex-1 overflow-auto max-h-80">
            {selectedFrame ? (
              <pre className="text-xs leading-relaxed font-mono text-slate-200 whitespace-pre-wrap break-words">
                {typeof selectedFrame.step.payload === 'string'
                  ? selectedFrame.step.payload
                  : JSON.stringify(selectedFrame.step.payload, null, 2)}
              </pre>
            ) : (
              <p className="text-xs font-mono text-slate-400">
                Select a trace frame on the left or run a scenario to inspect the serialized payload.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
