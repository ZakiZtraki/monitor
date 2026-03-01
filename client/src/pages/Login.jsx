import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Login() {
  const { login }             = useAuth();
  const [username, setUser]   = useState('');
  const [password, setPass]   = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-terminal-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo / title */}
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">⬡</div>
          <h1 className="text-2xl font-bold text-terminal-text">Claude Code Gateway</h1>
          <p className="mt-1 text-sm text-terminal-muted">Secure LAN access via the web</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-terminal-sidebar border border-terminal-border rounded-lg p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-terminal-muted mb-1 uppercase tracking-wider">
              Username
            </label>
            <input
              type="text"
              autoComplete="username"
              value={username}
              onChange={e => setUser(e.target.value)}
              required
              className="w-full bg-terminal-bg border border-terminal-border rounded px-3 py-2
                text-terminal-text text-sm font-mono placeholder-terminal-muted
                focus:border-terminal-accent focus:outline-none transition-colors"
              placeholder="admin"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-terminal-muted mb-1 uppercase tracking-wider">
              Password
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPass(e.target.value)}
              required
              className="w-full bg-terminal-bg border border-terminal-border rounded px-3 py-2
                text-terminal-text text-sm font-mono placeholder-terminal-muted
                focus:border-terminal-accent focus:outline-none transition-colors"
              placeholder="••••••••••••"
            />
          </div>

          {error && (
            <div className="text-terminal-red text-xs px-3 py-2 bg-terminal-red/10 border border-terminal-red/30 rounded">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 font-semibold text-sm rounded
              bg-terminal-accent text-terminal-bg
              hover:bg-terminal-accent/90 transition-colors
              disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-terminal-muted">
          Connections are end-to-end encrypted via TLS
        </p>
      </div>
    </div>
  );
}
