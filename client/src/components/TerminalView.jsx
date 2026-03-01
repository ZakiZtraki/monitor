import { useEffect, useRef, useCallback } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import '@xterm/xterm/css/xterm.css';
import { useWebSocket } from '../hooks/useWebSocket.js';

const TERMINAL_THEME = {
  background:   '#0d1117',
  foreground:   '#c9d1d9',
  cursor:       '#58a6ff',
  cursorAccent: '#0d1117',
  black:        '#484f58',
  red:          '#ff7b72',
  green:        '#3fb950',
  yellow:       '#d29922',
  blue:         '#58a6ff',
  magenta:      '#bc8cff',
  cyan:         '#39c5cf',
  white:        '#b1bac4',
  brightBlack:  '#6e7681',
  brightRed:    '#ffa198',
  brightGreen:  '#56d364',
  brightYellow: '#e3b341',
  brightBlue:   '#79c0ff',
  brightMagenta:'#d2a8ff',
  brightCyan:   '#56d4dd',
  brightWhite:  '#f0f6fc',
};

export default function TerminalView({ sessionId, onExit }) {
  const containerRef = useRef(null);
  const termRef      = useRef(null);
  const fitRef       = useRef(null);

  const handleMessage = useCallback(msg => {
    if (!termRef.current) return;
    switch (msg.type) {
      case 'output':
        termRef.current.write(msg.data);
        break;
      case 'session-exit':
        termRef.current.write(`\r\n\x1b[33m[Session ended: code ${msg.code}]\x1b[0m\r\n`);
        onExit?.();
        break;
      case 'error':
        termRef.current.write(`\r\n\x1b[31m[Error: ${msg.message}]\x1b[0m\r\n`);
        break;
      default:
        break;
    }
  }, [onExit]);

  const { send, status } = useWebSocket({
    sessionId,
    onMessage: handleMessage,
    onOpen: () => {
      if (termRef.current) {
        termRef.current.write('\x1b[32m[Connected]\x1b[0m\r\n');
        sendResize();
      }
    },
    onClose: () => {
      if (termRef.current) {
        termRef.current.write('\x1b[33m[Disconnected — reconnecting…]\x1b[0m\r\n');
      }
    },
  });

  const sendRef = useRef(send);
  sendRef.current = send;

  const sendResize = useCallback(() => {
    if (termRef.current) {
      sendRef.current({ type: 'resize', cols: termRef.current.cols, rows: termRef.current.rows });
    }
  }, []);

  // Init terminal
  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      fontFamily: 'JetBrains Mono, Fira Code, Menlo, monospace',
      fontSize: 14,
      lineHeight: 1.2,
      cursorBlink: true,
      cursorStyle: 'block',
      scrollback: 5000,
      theme: TERMINAL_THEME,
      allowProposedApi: true,
    });

    const fitAddon   = new FitAddon();
    const linksAddon = new WebLinksAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(linksAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    termRef.current = term;
    fitRef.current  = fitAddon;

    term.onData(data => sendRef.current({ type: 'input', data }));

    // Resize observer
    const ro = new ResizeObserver(() => {
      try {
        fitAddon.fit();
        sendRef.current({ type: 'resize', cols: term.cols, rows: term.rows });
      } catch {}
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      term.dispose();
      termRef.current = null;
    };
  }, []); // only once per mount

  const statusColor = status === 'open' ? 'bg-terminal-green' : status === 'connecting' ? 'bg-terminal-yellow' : 'bg-terminal-red';

  return (
    <div className="flex flex-col h-full bg-terminal-bg">
      {/* Status bar */}
      <div className="flex items-center gap-2 px-3 py-1 bg-terminal-sidebar border-b border-terminal-border text-xs text-terminal-muted">
        <span className={`w-2 h-2 rounded-full ${statusColor}`} />
        <span>{status === 'open' ? 'Connected' : status === 'connecting' ? 'Connecting…' : 'Disconnected'}</span>
        <span className="ml-auto font-mono opacity-60">{sessionId.slice(0, 8)}</span>
      </div>
      {/* xterm container */}
      <div ref={containerRef} className="flex-1 overflow-hidden" />
    </div>
  );
}
