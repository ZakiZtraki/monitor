import { useState } from 'react';
import { sessionsApi } from '../api/client.js';

export default function Sidebar({ sessions, activeId, onSelect, onNew, onClose, username, onLogout }) {
  const [creating, setCreating] = useState(false);

  async function handleNew() {
    setCreating(true);
    try { await onNew(); } finally { setCreating(false); }
  }

  return (
    <aside className="flex flex-col w-64 bg-terminal-sidebar border-r border-terminal-border select-none">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-terminal-border">
        <span className="text-terminal-accent text-lg">⬡</span>
        <span className="font-semibold text-terminal-text text-sm">Claude Code Gateway</span>
      </div>

      {/* Sessions */}
      <div className="flex-1 overflow-y-auto py-2">
        <div className="px-3 mb-1 text-xs font-semibold uppercase text-terminal-muted tracking-wider">Sessions</div>
        {sessions.length === 0 && (
          <div className="px-3 py-2 text-xs text-terminal-muted italic">No active sessions</div>
        )}
        {sessions.map(s => (
          <button
            key={s.id}
            onClick={() => onSelect(s.id)}
            className={`w-full flex items-center gap-2 px-3 py-2 text-left text-sm transition-colors
              ${activeId === s.id
                ? 'bg-terminal-accent/20 text-terminal-accent'
                : 'text-terminal-text hover:bg-white/5'}`}
          >
            <span className="w-2 h-2 rounded-full bg-terminal-green flex-shrink-0" />
            <span className="truncate font-mono text-xs">{s.id.slice(0, 8)}</span>
            <button
              onClick={e => { e.stopPropagation(); onClose(s.id); }}
              className="ml-auto text-terminal-muted hover:text-terminal-red transition-colors"
              title="Close session"
            >✕</button>
          </button>
        ))}
      </div>

      {/* New session button */}
      <div className="p-3 border-t border-terminal-border">
        <button
          onClick={handleNew}
          disabled={creating}
          className="w-full py-2 px-3 text-sm font-medium rounded bg-terminal-accent/10 text-terminal-accent
            border border-terminal-accent/30 hover:bg-terminal-accent/20 transition-colors
            disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {creating ? 'Starting…' : '+ New Session'}
        </button>
      </div>

      {/* User / logout */}
      <div className="flex items-center gap-2 px-4 py-3 border-t border-terminal-border">
        <span className="w-7 h-7 rounded-full bg-terminal-accent/20 flex items-center justify-center text-terminal-accent text-xs font-bold">
          {username?.[0]?.toUpperCase()}
        </span>
        <span className="flex-1 text-sm text-terminal-text truncate">{username}</span>
        <button
          onClick={onLogout}
          className="text-xs text-terminal-muted hover:text-terminal-red transition-colors"
          title="Logout"
        >↩</button>
      </div>
    </aside>
  );
}
