import React, { useState } from 'react';
import { api } from '../api/client';
import { User } from '../types';
import { LiquidGlassBackdrop } from './LiquidGlassBackdrop';

interface AuthScreenProps {
  onAuthenticated: (user: User, action: 'login' | 'register' | 'guest') => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<'player' | 'creator'>('player');
  const [guestName, setGuestName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(email, password, username, role);
      onAuthenticated(res.user, mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.guest(guestName.trim() || undefined);
      onAuthenticated(res.user, 'guest');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Guest sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <LiquidGlassBackdrop showWatermark />
      <div className="jp-vertical-rail left" aria-hidden="true">
        ピクセル・アーケード・スタジアム ★ 2D 対戦プラットフォーム
      </div>
      <div className="jp-vertical-rail right" aria-hidden="true">
        ペンファイト ・ 卓球 ・ チェス ★ クリエイター参加型
      </div>

      <div className="auth-card">
        <div className="auth-stripe-bar" aria-hidden="true">
          <span>ARCADE ENTRY // 入場口</span>
          <span className="hanko-stamp">極</span>
        </div>

        <div className="auth-brand">
          <div className="brand-row">
            <span className="brand-badge">PIXEL GAMES // ピクセル</span>
            <span className="jp-pill-tag">TOKYO POP</span>
          </div>
          <h1>ENTER THE ARCADE</h1>
          <p>
            Fast-paced 2D duels—<strong>Pen Fight</strong>,{' '}
            <strong>Table Tennis</strong> &amp; <strong>Chess</strong>—plus
            creator-built browser games.
          </p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => setMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => setMode('register')}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && (
            <label>
              Display Name
              <input
                type="text"
                placeholder="ArcadeAce"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </label>

          {mode === 'register' && (
            <label>
              Account Role
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as 'player' | 'creator')
                }
              >
                <option value="player">Player</option>
                <option value="creator">Creator</option>
              </select>
            </label>
          )}

          {error && (
            <div className="error-banner">
              <div>{error}</div>
              {mode === 'register' &&
                error.toLowerCase().includes('already') && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ marginTop: '8px', padding: '6px 10px', fontSize: '12px' }}
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                  >
                    Switch to Sign In with this email →
                  </button>
                )}
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In & Play'
                : 'Create Account & Play'}
          </button>
        </form>

        <div className="auth-divider">
          <span>OR</span>
        </div>

        <div className="guest-box">
          <input
            type="text"
            placeholder="Optional guest nickname"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
          />
          <button
            type="button"
            className="btn-guest"
            onClick={handleGuest}
            disabled={loading}
          >
            Quick Guest Play →
          </button>
        </div>
      </div>
    </div>
  );
};
