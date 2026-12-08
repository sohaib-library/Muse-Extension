import React from 'react';
import { RefreshCw } from 'lucide-react';
import { BridgeConfig, McpTransport } from '../types/bridge';

interface ConfigControlsProps {
  config: BridgeConfig;
  onChange: (patch: Partial<BridgeConfig>) => void;
}

function generateToken(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return (
    'muse_' +
    Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  );
}

export const ConfigControls: React.FC<ConfigControlsProps> = ({ config, onChange }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Bridge Parameters
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Updates both simulated trace frames and generated code scaffolds in real time.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Port or CDP Port or Native Host */}
        {(config.method === 'websocket' || config.method === 'mcp') && (
          <div>
            <label
              htmlFor="bridge-port"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Loopback Port
            </label>
            <input
              id="bridge-port"
              type="number"
              min={1024}
              max={65535}
              value={config.port}
              onChange={(e) =>
                onChange({ port: Math.max(1024, Math.min(65535, Number(e.target.value) || 49200)) })
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {config.method === 'cdp' && (
          <div>
            <label
              htmlFor="cdp-port"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Remote Debugging Port
            </label>
            <input
              id="cdp-port"
              type="number"
              min={1024}
              max={65535}
              value={config.cdpPort}
              onChange={(e) =>
                onChange({ cdpPort: Math.max(1024, Math.min(65535, Number(e.target.value) || 9222)) })
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {(config.method === 'websocket' || config.method === 'mcp') && (
          <div>
            <label
              htmlFor="auth-token"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Local Auth Token
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="auth-token"
                type="text"
                value={config.authToken}
                onChange={(e) => onChange({ authToken: e.target.value })}
                className="w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onChange({ authToken: generateToken() })}
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
                title="Generate random local token"
                aria-label="Generate random local token"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {config.method === 'mcp' && (
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              MCP Transport
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100">
              {(['stdio', 'streamable-http'] as McpTransport[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChange({ mcpTransport: t })}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.mcpTransport === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'stdio' ? 'stdio' : 'HTTP'}
                </button>
              ))}
            </div>
          </div>
        )}

        {config.method === 'native-messaging' && (
          <div className="sm:col-span-2">
            <label
              htmlFor="native-host-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Native Messaging Host ID
            </label>
            <input
              id="native-host-name"
              type="text"
              value={config.nativeHostName}
              onChange={(e) => onChange({ nativeHostName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {/* Workspace File & Line (used across methods) */}
        <div>
          <label
            htmlFor="sample-file"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Target Workspace File
          </label>
          <input
            id="sample-file"
            type="text"
            value={config.sampleFilePath}
            onChange={(e) => onChange({ sampleFilePath: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sample-line"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Target Line
          </label>
          <input
            id="sample-line"
            type="number"
            min={1}
            max={99999}
            value={config.sampleLine}
            onChange={(e) =>
              onChange({ sampleLine: Math.max(1, Number(e.target.value) || 1) })
            }
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
