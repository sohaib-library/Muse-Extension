export type MethodId =
  | 'websocket'
  | 'mcp'
  | 'native-messaging'
  | 'cdp'
  | 'uri-scheme';

export type IdeId = 'vscode' | 'cursor' | 'jetbrains';

export type BrowserId = 'chrome-muse' | 'chromium' | 'firefox';

export type McpTransport = 'stdio' | 'streamable-http';

export interface BridgeConfig {
  method: MethodId;
  ide: IdeId;
  browser: BrowserId;
  port: number;
  cdpPort: number;
  authToken: string;
  nativeHostName: string;
  mcpTransport: McpTransport;
  sampleFilePath: string;
  sampleLine: number;
}

export interface FlowStep {
  id: string;
  from: 'browser' | 'bridge' | 'ide';
  to: 'browser' | 'bridge' | 'ide';
  label: string;
  channel: string;
  payload: Record<string, unknown> | string;
}

export interface SimulationScenario {
  id: string;
  title: string;
  description: string;
  direction: 'Browser -> IDE' | 'IDE -> Browser' | 'Two-way';
  steps: FlowStep[];
}

export interface ScaffoldFile {
  id: string;
  filename: string;
  role: 'Browser Extension' | 'IDE / Host' | 'Configuration';
  language: string;
  content: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
  critical?: boolean;
}

export interface MethodSpec {
  id: MethodId;
  index: string;
  name: string;
  shortName: string;
  recommended?: boolean;
  direction: 'Two-way' | 'One-way';
  transport: string;
  openPort: string;
  setupEffort: 'Minimal' | 'Low' | 'Medium' | 'High';
  summary: string;
  bestFor: string;
  architectureNodes: {
    browserLabel: string;
    bridgeLabel: string;
    ideLabel: string;
  };
  tradeoffs: {
    strengths: string[];
    constraints: string[];
  };
  scenarios: SimulationScenario[];
  checklist: ChecklistItem[];
}
