import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLearning } from '../context/LearningContext';

export default function AuthScreen() {
  const { signIn, signUp, enterGuestMode } = useAuth();
  const { state, toggleTheme } = useLearning();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password);
        if (error) setErrorMsg(error);
      } else {
        const { error, needsEmailConfirmation } = await signUp(email, password, name);
        if (error) {
          setErrorMsg(error);
        } else if (needsEmailConfirmation) {
          setSuccessMsg(
            'Account erstellt! Bitte bestätige kurz deine E-Mail-Adresse über den Link in deinem Postfach, bevor du dich anmeldest.'
          );
          setMode('login');
          setPassword('');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <button
        id="auth-theme-toggle"
        type="button"
        className="btn btn-icon btn-sm auth-theme-toggle"
        onClick={toggleTheme}
        title="Hell/Dunkel wechseln"
        aria-label="Farbschema wechseln"
      >
        {state.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      </button>

      <div className="auth-card">
        <div className="auth-brand" style={{ flexDirection: 'column', gap: 4 }}>
          <div className="brand-wordmark">
            <span className="brand-title" style={{ fontSize: '1.15rem' }}>EComPrep</span>
            <span className="brand-year">2027</span>
          </div>
          <div className="brand-sub">IHK Abschlussprüfung E-Commerce 2027 · Persönlicher Lernstand auf Handy &amp; PC</div>
        </div>

        <div className="tab-bar" role="tablist" aria-label="Anmeldung oder Registrierung">
          <button
            id="auth-tab-login"
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => switchMode('login')}
          >
            Anmelden
          </button>
          <button
            id="auth-tab-register"
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => switchMode('register')}
          >
            Registrieren
          </button>
        </div>

        {errorMsg && (
          <div className="callout danger" role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="callout teal" role="status" style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {mode === 'register' && (
            <label className="field" htmlFor="auth-name">
              <span className="field-label">Vorname / Benutzername</span>
              <input
                id="auth-name"
                type="text"
                className="input"
                placeholder="z. B. Max M."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
              />
            </label>
          )}

          <label className="field" htmlFor="auth-email">
            <span className="field-label">E-Mail-Adresse</span>
            <input
              id="auth-email"
              type="email"
              className="input"
              placeholder="name@beispiel.de"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>

          <label className="field" htmlFor="auth-password">
            <span className="field-label">Passwort</span>
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder="Mindestens 6 Zeichen"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>

          <button
            id="auth-submit-btn"
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 2 }}
            disabled={submitting}
          >
            {submitting
              ? mode === 'login'
                ? 'Wird angemeldet…'
                : 'Account wird erstellt…'
              : mode === 'login'
                ? 'Anmelden'
                : 'Account erstellen'}
          </button>
        </form>

        <div className="auth-divider">
          <span>oder</span>
        </div>

        <button
          id="auth-guest-btn"
          type="button"
          className="btn"
          style={{ width: '100%' }}
          onClick={enterGuestMode}
        >
          Ohne Account fortfahren (nur lokal auf diesem Gerät)
        </button>
      </div>
    </div>
  );
}
