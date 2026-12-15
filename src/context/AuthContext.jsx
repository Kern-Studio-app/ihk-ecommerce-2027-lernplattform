import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SITE_REDIRECT_URL, supabase } from '../lib/supabase';

const GUEST_STORAGE_KEY = 'ecomprepp_guest_mode';

function mapAuthError(err) {
  const msg = (err?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'E-Mail oder Passwort ist falsch.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Diese E-Mail-Adresse ist bereits registriert.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in deinem Postfach.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests') || err?.status === 429) {
    return 'Zu viele Anfragen. Bitte warte kurz oder nutze die Anmeldung ohne E-Mail-Bestätigung.';
  }
  if (msg.includes('password') && (msg.includes('least') || msg.includes('length') || msg.includes('6'))) {
    return 'Das Passwort muss mindestens 6 Zeichen lang sein.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Bitte gib eine gültige E-Mail-Adresse ein.';
  }
  return err?.message || 'Anmeldung fehlgeschlagen. Bitte versuche es erneut.';
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(() => {
    try {
      return sessionStorage.getItem(GUEST_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data?.session || null);
        if (data?.session) {
          setIsGuest(false);
          try {
            sessionStorage.removeItem(GUEST_STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession || null);
      if (nextSession) {
        setIsGuest(false);
        try {
          sessionStorage.removeItem(GUEST_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      }
      setLoading(false);
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const user = session?.user || null;

  const displayName = useMemo(() => {
    const metaName = user?.user_metadata?.display_name?.trim();
    if (metaName) return metaName;
    if (user?.email) return user.email.split('@')[0];
    return 'Gast';
  }, [user]);

  const signIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { error: mapAuthError(error) };
    }
    setIsGuest(false);
    try {
      sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return { error: null };
  }, []);

  const signUp = useCallback(async (email, password, name) => {
    const cleanName = name.trim();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: cleanName },
        emailRedirectTo: SITE_REDIRECT_URL,
      },
    });
    if (error) {
      return { error: mapAuthError(error), needsEmailConfirmation: false };
    }
    if (data?.session) {
      setIsGuest(false);
      try {
        sessionStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    return {
      error: null,
      needsEmailConfirmation: !data?.session,
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setIsGuest(false);
    try {
      sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const enterGuestMode = useCallback(() => {
    setIsGuest(true);
    try {
      sessionStorage.setItem(GUEST_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const exitGuestMode = useCallback(() => {
    setIsGuest(false);
    try {
      sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        isGuest,
        displayName,
        signIn,
        signUp,
        signOut,
        enterGuestMode,
        exitGuestMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
