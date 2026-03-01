import { useState, useEffect, useCallback } from 'react';
import Sidebar from '../components/Sidebar.jsx';
import TerminalView from '../components/TerminalView.jsx';
import { sessionsApi } from '../api/client.js';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Dashboard() {
  const { user, logout }          = useAuth();
  const [sessions, setSessions]   = useState([]);
  const [activeId, setActiveId]   = useState(null);
  const [error, setError]         = useState('');

  // Load existing sessions on mount
  useEffect(() => {
    sessionsApi.list()
      .then(r => {
        setSessions(r.data);
        if (r.data.length > 0) setActiveId(r.data[0].id);
      })
      .catch(() => setError('Failed to load sessions'));
  }, []);

  const handleNew = useCallback(async () => {
    setError('');
    try {
      const { data: session } = await sessionsApi.create(Math.floor(window.innerWidth / 9), Math.floor(window.innerHeight / 18));
      setSessions(prev => [...prev, session]);
      setActiveId(session.id);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create session');
    }
  }, []);

  const handleClose = useCallback(async id => {
    try {
      await sessionsApi.remove(id);
    } catch {}
    setSessions(prev => {
      const next = prev.filter(s => s.id !== id);
      if (activeId === id) setActiveId(next[0]?.id || null);
      return next;
    });
  }, [activeId]);

  const handleExit = useCallback(id => {
    setSessions(prev => prev.filter(s => s.id !== id));
    if (activeId === id) setActiveId(null);
  }, [activeId]);

  const activeSession = sessions.find(s => s.id === activeId);

  return (
    <div className="flex h-screen bg-terminal-bg text-terminal-text overflow-hidden">
      <Sidebar
        sessions={sessions}
        activeId={activeId}
        onSelect={setActiveId}
        onNew={handleNew}
        onClose={handleClose}
        username={user?.username}
        onLogout={logout}
      />

      <main className="flex-1 flex flex-col overflow-hidden">
        {error && (
          <div className="px-4 py-2 text-xs text-terminal-red bg-terminal-red/10 border-b border-terminal-red/30">
            {error}
            <button onClick={() => setError('')} className="ml-2 underline">dismiss</button>
          </div>
        )}

        {activeSession ? (
          <TerminalView
            key={activeSession.id}
            sessionId={activeSession.id}
            onExit={() => handleExit(activeSession.id)}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-terminal-muted">
            <span className="text-6xl opacity-20">⬡</span>
            <p className="text-sm">No active session.</p>
            <button
              onClick={handleNew}
              className="px-4 py-2 text-sm font-medium rounded bg-terminal-accent/10 text-terminal-accent
                border border-terminal-accent/30 hover:bg-terminal-accent/20 transition-colors"
            >
              + Start a new Claude Code session
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
