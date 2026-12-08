import {
  BridgeConfig,
  BrowserId,
  IdeId,
  MethodId,
  MethodSpec,
  ScaffoldFile,
} from '../types/bridge';

export const IDE_OPTIONS: { id: IdeId; label: string; scheme: string; runtime: string }[] = [
  { id: 'vscode', label: 'VS Code', scheme: 'vscode://', runtime: 'Node.js Extension Host' },
  { id: 'cursor', label: 'Cursor', scheme: 'cursor://', runtime: 'VS Code Fork + MCP Host' },
  { id: 'jetbrains', label: 'JetBrains', scheme: 'jetbrains://', runtime: 'JVM / IntelliJ Platform' },
];

export const BROWSER_OPTIONS: { id: BrowserId; label: string; engine: string }[] = [
  { id: 'chrome-muse', label: 'Chrome (Muse Ext)', engine: 'Manifest V3' },
  { id: 'chromium', label: 'Chromium / Edge / Arc', engine: 'Manifest V3' },
  { id: 'firefox', label: 'Firefox', engine: 'WebExtensions MV3' },
];

export const METHOD_SPECS: MethodSpec[] = [
  {
    id: 'websocket',
    index: '01',
    name: 'Local WebSocket / HTTP Bridge',
    shortName: 'WebSocket Bridge',
    recommended: true,
    direction: 'Two-way',
    transport: 'ws://127.0.0.1:PORT',
    openPort: 'Yes (loopback)',
    setupEffort: 'Low',
    summary:
      'Your IDE extension starts a local WebSocket and HTTP server bound strictly to 127.0.0.1 with a short-lived auth token, while the browser extension connects as a client.',
    bestFor:
      'Real-time two-way sync: sending DOM elements, console errors, screenshots, or browser context to the IDE, and triggering browser actions from the IDE.',
    architectureNodes: {
      browserLabel: 'Extension Background Worker',
      bridgeLabel: 'ws://127.0.0.1 + Token',
      ideLabel: 'IDE Extension Server',
    },
    tradeoffs: {
      strengths: [
        'Low-latency bidirectional messaging for DOM selection, console logs, and live reload triggers.',
        'Works uniformly across Chrome (Muse), Chromium browsers, and Firefox without native host installers.',
        'Easy to authenticate with a per-session bearer token and Origin header validation.',
      ],
      constraints: [
        'Requires binding a localhost TCP port and handling port collisions across multiple IDE windows.',
        'Chrome Manifest V3 service workers sleep when idle; use chrome.alarms or keepalive pings.',
      ],
    },
    scenarios: [
      {
        id: 'ws-dom-inspect',
        title: 'Send Selected DOM Element',
        description: 'User picks an element with the Muse overlay and pushes selector, styles, and source hints to the editor.',
        direction: 'Browser -> IDE',
        steps: [
          {
            id: 's1',
            from: 'browser',
            to: 'bridge',
            label: 'Emit dom.elementSelected over WS',
            channel: 'ws://127.0.0.1',
            payload: {
              jsonrpc: '2.0',
              id: 101,
              method: 'dom.elementSelected',
              params: {
                selector: 'button.checkout-submit',
                componentHint: 'CheckoutFooter.tsx:42',
                computedBox: { width: 184, height: 40 },
              },
            },
          },
          {
            id: 's2',
            from: 'bridge',
            to: 'ide',
            label: 'Verify token and route to workspace',
            channel: 'Extension Host IPC',
            payload: {
              authenticated: true,
              workspaceAction: 'revealLine',
              file: 'src/components/CheckoutFooter.tsx',
              line: 42,
            },
          },
          {
            id: 's3',
            from: 'ide',
            to: 'browser',
            label: 'Acknowledge element opened in editor',
            channel: 'ws://127.0.0.1',
            payload: {
              jsonrpc: '2.0',
              id: 101,
              result: { opened: true, activeEditor: 'CheckoutFooter.tsx' },
            },
          },
        ],
      },
      {
        id: 'ws-console-error',
        title: 'Forward Console Error',
        description: 'Capture an uncaught browser runtime exception and attach the stack trace to the active IDE session.',
        direction: 'Browser -> IDE',
        steps: [
          {
            id: 'e1',
            from: 'browser',
            to: 'bridge',
            label: 'Push console.error event',
            channel: 'ws://127.0.0.1',
            payload: {
              jsonrpc: '2.0',
              method: 'runtime.consoleError',
              params: {
                level: 'error',
                message: 'TypeError: Cannot read properties of undefined (reading "map")',
                url: 'http://localhost:3000/src/CartDrawer.tsx:88:19',
              },
            },
          },
          {
            id: 'e2',
            from: 'bridge',
            to: 'ide',
            label: 'Publish to IDE Output & Diagnostics',
            channel: 'IDE Diagnostics API',
            payload: {
              diagnosticCollection: 'browser-bridge',
              severity: 'Error',
              targetFile: 'src/CartDrawer.tsx',
              line: 88,
            },
          },
        ],
      },
      {
        id: 'ws-ide-reload',
        title: 'Trigger Browser Action from IDE',
        description: 'IDE saves a stylesheet or runs a command and instructs the browser extension to capture a viewport screenshot.',
        direction: 'IDE -> Browser',
        steps: [
          {
            id: 'r1',
            from: 'ide',
            to: 'bridge',
            label: 'Dispatch browser.captureVisibleTab',
            channel: 'Extension Host IPC',
            payload: {
              jsonrpc: '2.0',
              id: 204,
              method: 'browser.captureVisibleTab',
              params: { format: 'png', quality: 92 },
            },
          },
          {
            id: 'r2',
            from: 'bridge',
            to: 'browser',
            label: 'Forward command to active extension tab',
            channel: 'ws://127.0.0.1',
            payload: {
              command: 'browser.captureVisibleTab',
              requestId: 204,
            },
          },
          {
            id: 'r3',
            from: 'browser',
            to: 'ide',
            label: 'Return base64 viewport snapshot',
            channel: 'ws://127.0.0.1',
            payload: {
              jsonrpc: '2.0',
              id: 204,
              result: { mimeType: 'image/png', bytes: 184220, viewport: '1440x900' },
            },
          },
        ],
      },
    ],
    checklist: [
      {
        id: 'ws-c1',
        title: 'Bind strictly to 127.0.0.1 (never 0.0.0.0)',
        detail: 'Prevent LAN peers from reaching your local IDE WebSocket server.',
        critical: true,
      },
      {
        id: 'ws-c2',
        title: 'Validate Origin and per-session Bearer token',
        detail: 'Reject upgrade requests unless the Origin matches your extension ID and the token matches the IDE session secret.',
        critical: true,
      },
      {
        id: 'ws-c3',
        title: 'Handle Manifest V3 service worker hibernation',
        detail: 'Use exponential backoff reconnects and periodic heartbeat frames while a devtools or inspect session is active.',
      },
      {
        id: 'ws-c4',
        title: 'Support dynamic port discovery across windows',
        detail: 'Write the active port and token to a per-workspace lockfile or probe a narrow port range when multiple IDE windows run.',
      },
    ],
  },
  {
    id: 'mcp',
    index: '02',
    name: 'MCP (Model Context Protocol) Server',
    shortName: 'MCP Server',
    direction: 'Two-way',
    transport: 'JSON-RPC (stdio / HTTP)',
    openPort: 'Optional (HTTP mode)',
    setupEffort: 'Medium',
    summary:
      'A local MCP server connects to both the IDE and the browser extension, exposing shared tools for reading/editing files, inspecting tabs, and running commands.',
    bestFor:
      'Connecting AI agents (like Muse or browser agents) directly to AI-capable IDEs such as Cursor, VS Code Copilot/Agents, or JetBrains AI.',
    architectureNodes: {
      browserLabel: 'Muse / Browser Agent Client',
      bridgeLabel: 'Local MCP Server',
      ideLabel: 'AI-Capable IDE Host',
    },
    tradeoffs: {
      strengths: [
        'Standardized tool schema (tools/list, tools/call) understood natively by Cursor and VS Code MCP hosts.',
        'Decouples browser inspection tools from IDE workspace file-editing tools behind one protocol.',
        'Supports structured resources (open tabs, DOM trees) alongside executable tools.',
      ],
      constraints: [
        'Pure stdio MCP servers expect one parent process; pair with a small local HTTP/SSE or WS listener for the browser extension.',
        'Requires explicit user approval in the IDE for sensitive workspace tools.',
      ],
    },
    scenarios: [
      {
        id: 'mcp-tools-call',
        title: 'Invoke Workspace Tool from Browser Agent',
        description: 'Browser extension discovers IDE-exposed MCP tools and requests a targeted file edit.',
        direction: 'Two-way',
        steps: [
          {
            id: 'm1',
            from: 'browser',
            to: 'bridge',
            label: 'Send tools/call: inspect_and_patch',
            channel: 'Streamable HTTP / WS',
            payload: {
              jsonrpc: '2.0',
              id: 7,
              method: 'tools/call',
              params: {
                name: 'get_browser_context',
                arguments: { tabId: 42, includeConsole: true },
              },
            },
          },
          {
            id: 'm2',
            from: 'bridge',
            to: 'ide',
            label: 'Deliver context resource to IDE MCP client',
            channel: 'MCP stdio',
            payload: {
              jsonrpc: '2.0',
              id: 7,
              result: {
                content: [
                  {
                    type: 'text',
                    text: 'Active URL: http://localhost:3000 · 1 console warning in Header.tsx',
                  },
                ],
              },
            },
          },
        ],
      },
      {
        id: 'mcp-resource-read',
        title: 'Read Live Browser Tab Resource',
        description: 'IDE agent reads the live DOM snapshot URI exposed by the MCP browser bridge.',
        direction: 'IDE -> Browser',
        steps: [
          {
            id: 'mr1',
            from: 'ide',
            to: 'bridge',
            label: 'Request resources/read for active tab',
            channel: 'MCP stdio',
            payload: {
              jsonrpc: '2.0',
              id: 12,
              method: 'resources/read',
              params: { uri: 'browser://tabs/active/dom' },
            },
          },
          {
            id: 'mr2',
            from: 'bridge',
            to: 'browser',
            label: 'Query extension content script',
            channel: 'Local Bridge Socket',
            payload: { action: 'serializeAriaTree', maxDepth: 6 },
          },
          {
            id: 'mr3',
            from: 'browser',
            to: 'ide',
            label: 'Return compact DOM summary to IDE',
            channel: 'MCP stdio',
            payload: {
              uri: 'browser://tabs/active/dom',
              mimeType: 'application/json',
              nodesReturned: 48,
            },
          },
        ],
      },
    ],
    checklist: [
      {
        id: 'mcp-c1',
        title: 'Register server in IDE MCP configuration',
        detail: 'Add the command and args to .cursor/mcp.json, .vscode/mcp.json, or JetBrains MCP settings.',
        critical: true,
      },
      {
        id: 'mcp-c2',
        title: 'Keep stdout clean in stdio transport mode',
        detail: 'Write all server diagnostics to stderr so JSON-RPC frames on stdout are never corrupted.',
        critical: true,
      },
      {
        id: 'mcp-c3',
        title: 'Gate destructive file or shell tools behind confirmation',
        detail: 'Mark write/exec tools with clear schemas and require explicit host consent.',
      },
    ],
  },
  {
    id: 'native-messaging',
    index: '03',
    name: 'Native Messaging (connectNative)',
    shortName: 'Native Messaging',
    direction: 'Two-way',
    transport: 'stdin / stdout IPC',
    openPort: 'No',
    setupEffort: 'High',
    summary:
      'The browser extension spawns a registered local helper program via stdin/stdout using chrome.runtime.connectNative, which relays messages to the IDE over a Unix socket or named pipe.',
    bestFor:
      'Strict environments that forbid open localhost TCP ports, while still requiring reliable bidirectional messaging.',
    architectureNodes: {
      browserLabel: 'chrome.runtime.connectNative',
      bridgeLabel: 'Length-Prefixed stdin/stdout Host',
      ideLabel: 'IDE via Unix Socket / Pipe',
    },
    tradeoffs: {
      strengths: [
        'Zero open localhost TCP ports—eliminates port-scanning surface and firewall prompts.',
        'OS-enforced extension ID allowlist inside the native messaging host manifest.',
        'Supported across Chrome, Chromium, and Firefox WebExtensions.',
      ],
      constraints: [
        'Users must install a native host binary/script and register an OS-specific manifest file.',
        'Every message on stdin/stdout uses a 4-byte native-endian uint32 length prefix.',
      ],
    },
    scenarios: [
      {
        id: 'nm-handshake',
        title: 'Spawn Native Host & Relay to IDE',
        description: 'Extension opens a native port and sends a length-prefixed JSON payload through OS pipes.',
        direction: 'Two-way',
        steps: [
          {
            id: 'n1',
            from: 'browser',
            to: 'bridge',
            label: 'postMessage via connectNative port',
            channel: 'stdin (4B header + UTF-8 JSON)',
            payload: {
              lengthPrefixHex: '0x0000004A',
              body: { type: 'openFile', path: 'src/App.tsx', line: 18 },
            },
          },
          {
            id: 'n2',
            from: 'bridge',
            to: 'ide',
            label: 'Forward over local Unix domain socket',
            channel: '/tmp/ide-bridge.sock',
            payload: {
              type: 'openFile',
              path: 'src/App.tsx',
              line: 18,
              pid: 48210,
            },
          },
          {
            id: 'n3',
            from: 'ide',
            to: 'browser',
            label: 'Write length-prefixed ACK to stdout',
            channel: 'stdout (4B header + JSON)',
            payload: { ok: true, focusedWindow: 'workspace-main' },
          },
        ],
      },
    ],
    checklist: [
      {
        id: 'nm-c1',
        title: 'Enforce 32-bit uint length framing on stdin/stdout',
        detail: 'Read 4 bytes (little-endian on x86/ARM) before slicing the JSON body; enforce the 1 MB browser limit on host responses.',
        critical: true,
      },
      {
        id: 'nm-c2',
        title: 'Install OS manifest with exact allowed_origins',
        detail: 'Place JSON manifest in NativeMessagingHosts (macOS/Linux) or Windows Registry.',
        critical: true,
      },
      {
        id: 'nm-c3',
        title: 'Ensure executable bit and absolute path in host manifest',
        detail: 'Browsers reject relative paths or non-executable host entrypoints.',
      },
    ],
  },
  {
    id: 'cdp',
    index: '04',
    name: 'Chrome DevTools Protocol (CDP)',
    shortName: 'CDP Debugger',
    direction: 'Two-way',
    transport: 'CDP WebSocket / chrome.debugger',
    openPort: 'Yes (--remote-debugging-port)',
    setupEffort: 'Medium',
    summary:
      'The IDE extension attaches directly to a Chromium browser launched with remote debugging enabled, or proxies commands through chrome.debugger in an extension.',
    bestFor:
      'Deep browser automation, network/console capture, and live DOM inspection without writing heavy content scripts.',
    architectureNodes: {
      browserLabel: 'Chromium Target / Page',
      bridgeLabel: 'CDP WebSocket :9222',
      ideLabel: 'IDE CDP Client',
    },
    tradeoffs: {
      strengths: [
        'Full access to Runtime, DOM, Network, Page, and CSS domains directly from the IDE.',
        'Captures console logs, failed network requests, and screenshots without injecting content scripts.',
        'Exact bounding boxes and computed styles via DOM.getBoxModel and CSS.getMatchedStylesForNode.',
      ],
      constraints: [
        'Attaching chrome.debugger displays a browser infobar banner unless launched with --remote-debugging-port.',
        'Chromium-only (Firefox uses WebDriver BiDi rather than full CDP).',
      ],
    },
    scenarios: [
      {
        id: 'cdp-dom-capture',
        title: 'Inspect DOM & Console via CDP Domains',
        description: 'IDE enables Runtime + DOM domains and queries node styles directly over the debugger socket.',
        direction: 'Two-way',
        steps: [
          {
            id: 'c1',
            from: 'ide',
            to: 'bridge',
            label: 'Send Runtime.enable & DOM.getDocument',
            channel: 'ws://127.0.0.1:9222/devtools/page/...',
            payload: {
              id: 1,
              method: 'DOM.getDocument',
              params: { depth: 3, pierce: true },
            },
          },
          {
            id: 'c2',
            from: 'bridge',
            to: 'browser',
            label: 'Attach to target tab session',
            channel: 'Browser Target Session',
            payload: {
              targetId: 'E84A91C0B2',
              domainsEnabled: ['DOM', 'CSS', 'Runtime', 'Network'],
            },
          },
          {
            id: 'c3',
            from: 'browser',
            to: 'ide',
            label: 'Stream Runtime.consoleAPICalled events',
            channel: 'CDP Event Stream',
            payload: {
              method: 'Runtime.consoleAPICalled',
              params: {
                type: 'warning',
                args: [{ type: 'string', value: 'Hydration mismatch in NavHeader' }],
              },
            },
          },
        ],
      },
    ],
    checklist: [
      {
        id: 'cdp-c1',
        title: 'Use a dedicated browser user-data-dir for debugging',
        detail: 'Avoid exposing your personal profile when launching Chrome with --remote-debugging-port.',
        critical: true,
      },
      {
        id: 'cdp-c2',
        title: 'Fetch target WebSocket URL from /json/list',
        detail: 'Resolve the page-specific webSocketDebuggerUrl dynamically before opening the socket.',
      },
      {
        id: 'cdp-c3',
        title: 'Detach cleanly on IDE deactivate',
        detail: 'Always close the CDP session so the browser debugger banner clears when editing ends.',
      },
    ],
  },
  {
    id: 'uri-scheme',
    index: '05',
    name: 'Custom URI Schemes',
    shortName: 'Custom URI',
    direction: 'One-way',
    transport: 'vscode:// · cursor:// · jetbrains://',
    openPort: 'No',
    setupEffort: 'Minimal',
    summary:
      'The browser extension triggers an OS-registered protocol link such as vscode://file/... or a custom extension URI handler to jump straight to a source file and line.',
    bestFor:
      'Simple, one-way triggers (e.g., clicking an element in the browser to jump to a file/line in the IDE) with zero server setup.',
    architectureNodes: {
      browserLabel: 'Extension Click Handler',
      bridgeLabel: 'OS Protocol Dispatcher',
      ideLabel: 'Registered IDE Handler',
    },
    tradeoffs: {
      strengths: [
        'Zero background servers, zero ports, and zero native host binaries required.',
        'Built into VS Code, Cursor, and JetBrains Toolbox out of the box.',
        'Custom extension URI handlers (vscode://publisher.ext/open?...) allow passing structured query params.',
      ],
      constraints: [
        'Strictly one-way fire-and-forget; the browser cannot receive responses or stream updates.',
        'Browsers often show a protocol launch confirmation prompt on first invocation.',
      ],
    },
    scenarios: [
      {
        id: 'uri-jump',
        title: 'Jump from Inspected Element to File:Line',
        description: 'Clicking an inspected element opens the exact component file and line inside the chosen IDE.',
        direction: 'Browser -> IDE',
        steps: [
          {
            id: 'u1',
            from: 'browser',
            to: 'bridge',
            label: 'Navigate hidden anchor / tabs.update with URI',
            channel: 'OS Custom Scheme',
            payload: {
              uri: 'vscode://file/Users/dev/app/src/components/PricingCard.tsx:64:12',
            },
          },
          {
            id: 'u2',
            from: 'bridge',
            to: 'ide',
            label: 'OS focuses IDE window and opens file',
            channel: 'IDE URI Handler',
            payload: {
              openedFile: 'src/components/PricingCard.tsx',
              cursorPosition: { line: 64, column: 12 },
            },
          },
        ],
      },
    ],
    checklist: [
      {
        id: 'uri-c1',
        title: 'URL-encode file paths and query parameters',
        detail: 'Spaces or special characters in workspace paths must be encoded with encodeURIComponent.',
        critical: true,
      },
      {
        id: 'uri-c2',
        title: 'Sanitize URI payloads inside custom IDE handlers',
        detail: 'Never execute shell commands or trust unvalidated paths received via registerUriHandler.',
        critical: true,
      },
      {
        id: 'uri-c3',
        title: 'Avoid window.open popups inside sandboxed frames',
        detail: 'Trigger protocol links via chrome.tabs.update or an anchor click from the extension popup/content script.',
      },
    ],
  },
];

function getIdeScheme(ide: IdeId): string {
  switch (ide) {
    case 'vscode':
      return 'vscode';
    case 'cursor':
      return 'cursor';
    case 'jetbrains':
      return 'jetbrains';
  }
}

function getBrowserApiHint(browser: BrowserId): string {
  return browser === 'firefox' ? 'browser' : 'chrome';
}

export function generateScaffolds(config: BridgeConfig): ScaffoldFile[] {
  const api = getBrowserApiHint(config.browser);
  const scheme = getIdeScheme(config.ide);
  const isJetBrains = config.ide === 'jetbrains';
  const ideTitle =
    config.ide === 'vscode' ? 'VS Code' : config.ide === 'cursor' ? 'Cursor' : 'JetBrains';

  if (config.method === 'websocket') {
    const browserCode = `// ${config.browser} background service worker
const WS_URL = "ws://127.0.0.1:${config.port}";
const AUTH_TOKEN = "${config.authToken}";

let socket = null;

function connectBridge() {
  socket = new WebSocket(\`\${WS_URL}?token=\${encodeURIComponent(AUTH_TOKEN)}\`);

  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({
      jsonrpc: "2.0",
      method: "bridge.hello",
      params: { browser: "${config.browser}", targetIde: "${config.ide}" }
    }));
  });

  socket.addEventListener("message", async (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === "browser.captureVisibleTab") {
      const dataUrl = await ${api}.tabs.captureVisibleTab({ format: "png" });
      socket.send(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { dataUrl } }));
    }
  });

  socket.addEventListener("close", () => {
    setTimeout(connectBridge, 2000);
  });
}

${api}.runtime.onMessage.addListener((payload) => {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ jsonrpc: "2.0", method: payload.method, params: payload.params }));
  }
});

connectBridge();`;

    const ideCode = isJetBrains
      ? `// JetBrains Plugin Service (Kotlin) using java.net.http or Netty / Ktor
package com.muse.bridge

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.routing.*
import io.ktor.server.websocket.*
import io.ktor.websocket.*

class BrowserBridgeService(private val project: Project) {
    private val expectedToken = "${config.authToken}"

    fun startServer() {
        embeddedServer(Netty, host = "127.0.0.1", port = ${config.port}) {
            install(WebSockets)
            routing {
                webSocket("/") {
                    val token = call.request.queryParameters["token"]
                    if (token != expectedToken) {
                        close(CloseReason(CloseReason.Codes.VIOLATED_POLICY, "Invalid token"))
                        return@webSocket
                    }
                    for (frame in incoming) {
                        if (frame is Frame.Text) {
                            handleBrowserMessage(frame.readText())
                        }
                    }
                }
            }
        }.start(wait = false)
    }

    private fun handleBrowserMessage(rawJson: String) {
        ApplicationManager.getApplication().invokeLater {
            val file = LocalFileSystem.getInstance().findFileByPath("${config.sampleFilePath}")
            if (file != null) {
                OpenFileDescriptor(project, file, ${config.sampleLine - 1}, 0).navigate(true)
            }
        }
    }
}`
      : `// ${ideTitle} Extension (extension.ts)
import * as vscode from "vscode";
import { WebSocketServer } from "ws";

const EXPECTED_TOKEN = "${config.authToken}";

export function activate(context: vscode.ExtensionContext) {
  const wss = new WebSocketServer({ host: "127.0.0.1", port: ${config.port} });

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1:${config.port}");
    const origin = req.headers.origin ?? "";
    const isExtensionOrigin =
      origin.startsWith("chrome-extension://") || origin.startsWith("moz-extension://");

    if (url.searchParams.get("token") !== EXPECTED_TOKEN || !isExtensionOrigin) {
      ws.close(1008, "Unauthorized origin or token");
      return;
    }

    ws.on("message", async (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.method === "dom.elementSelected") {
        const uri = vscode.Uri.file(msg.params.file ?? "${config.sampleFilePath}");
        const doc = await vscode.workspace.openTextDocument(uri);
        const editor = await vscode.window.showTextDocument(doc);
        const line = Math.max(0, (msg.params.line ?? ${config.sampleLine}) - 1);
        const pos = new vscode.Position(line, 0);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(new vscode.Range(pos, pos));
      }
    });
  });

  context.subscriptions.push({ dispose: () => wss.close() });
}`;

    const configCode = `{
  "manifest_version": 3,
  "name": "Muse IDE Bridge",
  "version": "1.0.0",
  "permissions": ["activeTab", "tabs", "scripting"],
  "host_permissions": ["http://127.0.0.1:${config.port}/*"],
  "background": {
    "service_worker": "background.js",
    "type": "module"
  }
}`;

    return [
      { id: 'ws-browser', filename: 'background.ts', role: 'Browser Extension', language: 'typescript', content: browserCode },
      {
        id: 'ws-ide',
        filename: isJetBrains ? 'BrowserBridgeService.kt' : 'extension.ts',
        role: 'IDE / Host',
        language: isJetBrains ? 'kotlin' : 'typescript',
        content: ideCode,
      },
      { id: 'ws-manifest', filename: 'manifest.json', role: 'Configuration', language: 'json', content: configCode },
    ];
  }

  if (config.method === 'mcp') {
    const mcpServer = `// Local MCP Server bridging ${ideTitle} (${config.mcpTransport}) + ${config.browser}
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebSocketServer } from "ws";
import { z } from "zod";

const server = new McpServer({ name: "browser-ide-bridge", version: "1.0.0" });
let latestBrowserContext = { url: "about:blank", consoleErrors: [] as string[] };

// Local extension channel so the browser pushes live DOM/console snapshots
const wss = new WebSocketServer({ host: "127.0.0.1", port: ${config.port} });
wss.on("connection", (ws, req) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (url.searchParams.get("token") !== "${config.authToken}") {
    ws.close(1008, "Unauthorized");
    return;
  }
  ws.on("message", (buf) => {
    latestBrowserContext = JSON.parse(buf.toString());
  });
});

server.tool(
  "get_browser_context",
  "Read active tab URL, DOM selection, and recent console errors",
  { includeConsole: z.boolean().default(true) },
  async ({ includeConsole }) => ({
    content: [{
      type: "text",
      text: JSON.stringify({
        url: latestBrowserContext.url,
        consoleErrors: includeConsole ? latestBrowserContext.consoleErrors : [],
      }, null, 2),
    }],
  })
);

const transport = new StdioServerTransport();
await server.connect(transport);`;

    const browserClient = `// Browser extension forwarding context to the local MCP bridge
const MCP_WS = "ws://127.0.0.1:${config.port}?token=${config.authToken}";
const ws = new WebSocket(MCP_WS);

${api}.runtime.onMessage.addListener((event) => {
  if (ws.readyState === WebSocket.OPEN && event.type === "CONTEXT_UPDATE") {
    ws.send(JSON.stringify({
      url: event.url,
      selectedSelector: event.selector,
      consoleErrors: event.errors ?? []
    }));
  }
});`;

    const mcpConfigPath =
      config.ide === 'cursor'
        ? '.cursor/mcp.json'
        : config.ide === 'vscode'
        ? '.vscode/mcp.json'
        : 'jetbrains-mcp.json';

    const mcpConfig =
      config.mcpTransport === 'stdio'
        ? `{
  "mcpServers": {
    "browser-bridge": {
      "command": "node",
      "args": ["./dist/mcp-server.js"],
      "env": {
        "BRIDGE_TOKEN": "${config.authToken}",
        "BRIDGE_PORT": "${config.port}"
      }
    }
  }
}`
        : `{
  "mcpServers": {
    "browser-bridge": {
      "type": "http",
      "url": "http://127.0.0.1:${config.port}/mcp",
      "headers": {
        "Authorization": "Bearer ${config.authToken}"
      }
    }
  }
}`;

    return [
      { id: 'mcp-server', filename: 'mcp-server.ts', role: 'IDE / Host', language: 'typescript', content: mcpServer },
      { id: 'mcp-browser', filename: 'bridge-client.ts', role: 'Browser Extension', language: 'typescript', content: browserClient },
      { id: 'mcp-json', filename: mcpConfigPath, role: 'Configuration', language: 'json', content: mcpConfig },
    ];
  }

  if (config.method === 'native-messaging') {
    const hostScript = `#!/usr/bin/env node
// Native Messaging Host (${config.nativeHostName})
import net from "node:net";

const SOCKET_PATH = process.platform === "win32"
  ? "\\\\\\\\.\\\\pipe\\\\muse-ide-bridge"
  : "/tmp/muse-ide-bridge.sock";

function sendNativeMessage(payload) {
  const json = Buffer.from(JSON.stringify(payload), "utf8");
  const header = Buffer.alloc(4);
  header.writeUInt32LE(json.length, 0);
  process.stdout.write(Buffer.concat([header, json]));
}

let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length >= 4) {
    const msgLen = buffer.readUInt32LE(0);
    if (buffer.length < 4 + msgLen) break;
    const raw = buffer.subarray(4, 4 + msgLen).toString("utf8");
    buffer = buffer.subarray(4 + msgLen);

    const client = net.createConnection(SOCKET_PATH, () => {
      client.write(raw + "\\n");
    });
    client.on("data", (reply) => {
      sendNativeMessage(JSON.parse(reply.toString("utf8")));
      client.end();
    });
  }
});`;

    const browserNative = `// ${config.browser} Native Messaging client (no localhost port)
const port = ${api}.runtime.connectNative("${config.nativeHostName}");

port.onMessage.addListener((reply) => {
  console.log("IDE replied:", reply);
});

port.onDisconnect.addListener(() => {
  if (${api}.runtime.lastError) {
    console.error("Native host disconnected:", ${api}.runtime.lastError.message);
  }
});

export function jumpToSource(filePath: string, line: number) {
  port.postMessage({ type: "openFile", path: filePath, line });
}`;

    const hostManifest = `{
  "name": "${config.nativeHostName}",
  "description": "Local stdin/stdout bridge between browser extension and ${ideTitle}",
  "path": "/usr/local/bin/muse-native-host.mjs",
  "type": "stdio",
  ${
    config.browser === 'firefox'
      ? `"allowed_extensions": ["muse-bridge@example.org"]`
      : `"allowed_origins": ["chrome-extension://YOUR_EXTENSION_ID/"]`
  }
}`;

    return [
      { id: 'nm-browser', filename: 'native-client.ts', role: 'Browser Extension', language: 'typescript', content: browserNative },
      { id: 'nm-host', filename: 'muse-native-host.mjs', role: 'IDE / Host', language: 'javascript', content: hostScript },
      { id: 'nm-manifest', filename: `${config.nativeHostName}.json`, role: 'Configuration', language: 'json', content: hostManifest },
    ];
  }

  if (config.method === 'cdp') {
    const cdpClient = `// ${ideTitle} CDP Bridge Client attaching to Chromium --remote-debugging-port=${config.cdpPort}
import WebSocket from "ws";

interface CdpTarget {
  id: string;
  title: string;
  url: string;
  webSocketDebuggerUrl: string;
}

export async function attachToActiveTab() {
  const res = await fetch("http://127.0.0.1:${config.cdpPort}/json/list");
  const targets = (await res.json()) as CdpTarget[];
  const page = targets.find((t) => t.webSocketDebuggerUrl && t.url.startsWith("http"));
  if (!page) throw new Error("No inspectable HTTP target found on port ${config.cdpPort}");

  const cdp = new WebSocket(page.webSocketDebuggerUrl);
  let seq = 1;

  const send = (method: string, params: Record<string, unknown> = {}) => {
    cdp.send(JSON.stringify({ id: seq++, method, params }));
  };

  cdp.on("open", () => {
    send("Runtime.enable");
    send("DOM.enable");
    send("Network.enable");
  });

  cdp.on("message", (raw) => {
    const event = JSON.parse(raw.toString());
    if (event.method === "Runtime.consoleAPICalled" && event.params.type === "error") {
      console.error("Browser console error:", event.params.args);
    }
  });
}`;

    const extDebugger = `// Alternative: use ${api}.debugger inside a browser extension without launch flags
export async function attachExtensionDebugger(tabId: number) {
  await ${api}.debugger.attach({ tabId }, "1.3");
  await ${api}.debugger.sendCommand({ tabId }, "DOM.enable");
  await ${api}.debugger.sendCommand({ tabId }, "Runtime.enable");

  ${api}.debugger.onEvent.addListener((source, method, params) => {
    if (source.tabId === tabId && method === "Runtime.consoleAPICalled") {
      // Forward console payload to IDE
      console.log("CDP event:", method, params);
    }
  });
}`;

    const launchFlags = `{
  "chromeLaunchArgs": [
    "--remote-debugging-port=${config.cdpPort}",
    "--user-data-dir=/tmp/muse-cdp-profile",
    "--no-first-run"
  ],
  "discoveryEndpoint": "http://127.0.0.1:${config.cdpPort}/json/list"
}`;

    return [
      { id: 'cdp-ide', filename: 'cdp-client.ts', role: 'IDE / Host', language: 'typescript', content: cdpClient },
      { id: 'cdp-ext', filename: 'extension-debugger.ts', role: 'Browser Extension', language: 'typescript', content: extDebugger },
      { id: 'cdp-config', filename: 'cdp-launch.json', role: 'Configuration', language: 'json', content: launchFlags },
    ];
  }

  // uri-scheme
  const uriBrowser = `// ${config.browser} one-way jump to ${ideTitle} via custom URI scheme
export function openInIde(filePath: string, line = ${config.sampleLine}, column = 1) {
  const cleanPath = filePath.startsWith("/") ? filePath : \`/\${filePath}\`;
  ${
    isJetBrains
      ? `const uri = "${scheme}://idea/navigate/reference?project=app&path=" + encodeURIComponent(cleanPath) + ":" + line;`
      : `const uri = \`${scheme}://file\${encodeURI(cleanPath)}:\${line}:\${column}\`;`
  }

  // Trigger from extension context without blocked popup windows
  ${api}.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.id) {
      ${api}.tabs.update(tabs[0].id, { url: uri });
    }
  });
}

// Example call:
openInIde("${config.sampleFilePath}", ${config.sampleLine}, 1);`;

  const uriIdeHandler = isJetBrains
    ? `// JetBrains handles jetbrains://navigate/reference natively via Toolbox / IDE URL handler.
// Sample generated link:
// ${scheme}://idea/navigate/reference?project=workspace&path=${encodeURIComponent(config.sampleFilePath)}:${config.sampleLine}`
    : `// Custom ${ideTitle} extension URI handler for structured browser payloads
import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.window.registerUriHandler({
      async handleUri(uri: vscode.Uri) {
        const params = new URLSearchParams(uri.query);
        const file = params.get("file");
        const line = Number(params.get("line") ?? "1");
        if (!file) return;

        const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
        const editor = await vscode.window.showTextDocument(doc);
        const pos = new vscode.Position(Math.max(0, line - 1), 0);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(new vscode.Range(pos, pos));
      },
    })
  );
}`;

  const uriReference = `{
  "standardFileUri": "${scheme}://file${config.sampleFilePath}:${config.sampleLine}:1",
  "customExtensionUri": "${scheme}://muse.browser-bridge/open?file=${encodeURIComponent(config.sampleFilePath)}&line=${config.sampleLine}",
  "protocolMode": "one-way-trigger"
}`;

  return [
    { id: 'uri-browser', filename: 'jump-to-ide.ts', role: 'Browser Extension', language: 'typescript', content: uriBrowser },
    {
      id: 'uri-ide',
      filename: isJetBrains ? 'jetbrains-uri-notes.txt' : 'uri-handler.ts',
      role: 'IDE / Host',
      language: isJetBrains ? 'text' : 'typescript',
      content: uriIdeHandler,
    },
    { id: 'uri-sample', filename: 'uri-examples.json', role: 'Configuration', language: 'json', content: uriReference },
  ];
}

export function recommendMethod(needs: {
  twoWaySync: boolean;
  aiAgentTools: boolean;
  noOpenPorts: boolean;
  deepCdpInspection: boolean;
}): { method: MethodId; reason: string } {
  if (!needs.twoWaySync && !needs.aiAgentTools && !needs.deepCdpInspection) {
    return {
      method: 'uri-scheme',
      reason: 'One-way file/line jumps need zero local servers or background extensions—use Custom URI Schemes.',
    };
  }
  if (needs.aiAgentTools) {
    return {
      method: 'mcp',
      reason: 'An MCP Server exposes standardized tools and resources between browser AI agents and AI-capable IDEs.',
    };
  }
  if (needs.noOpenPorts) {
    return {
      method: 'native-messaging',
      reason: 'Native Messaging communicates over stdin/stdout IPC without binding any localhost TCP port.',
    };
  }
  if (needs.deepCdpInspection) {
    return {
      method: 'cdp',
      reason: 'Chrome DevTools Protocol gives direct access to DOM, Network, and Runtime domains without heavy content scripts.',
    };
  }
  return {
    method: 'websocket',
    reason: 'A Local WebSocket / HTTP Bridge offers the best balance of real-time two-way sync and cross-browser support.',
  };
}
