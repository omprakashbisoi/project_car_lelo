import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '@/api/endpoints';
import { getStoredTokens, setStoredTokens } from '@/api/client';
import type { LocationSummary, Tokens, User } from '@/types/api';

const GUEST_LOC_KEY = 'carlelo_guest_location';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  guestLocation: LocationSummary | null;
  setGuestLocation: (loc: LocationSummary | null) => void;
  setAuthSession: (user: User, tokens: Tokens) => void;
  refreshUser: () => Promise<User | null>;
  switchRole: (role: 'buyer' | 'seller') => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestLocation, setGuestLocationState] = useState<LocationSummary | null>(() => {
    try {
      const raw = localStorage.getItem(GUEST_LOC_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const setGuestLocation = useCallback((loc: LocationSummary | null) => {
    setGuestLocationState(loc);
    if (loc) localStorage.setItem(GUEST_LOC_KEY, JSON.stringify(loc));
    else localStorage.removeItem(GUEST_LOC_KEY);
  }, []);

  const refreshUser = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens) {
      setUser(null);
      return null;
    }
    try {
      const me = await authApi.me();
      setUser(me);
      return me;
    } catch {
      setStoredTokens(null);
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      await refreshUser();
      setLoading(false);
    })();
  }, [refreshUser]);

  const setAuthSession = useCallback((nextUser: User, tokens: Tokens) => {
    setStoredTokens(tokens);
    setUser(nextUser);
  }, []);

  const switchRole = useCallback(
    async (role: 'buyer' | 'seller') => {
      const res = await authApi.roleSwitch(role);
      setStoredTokens(res.tokens);
      await refreshUser();
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    const tokens = getStoredTokens();
    if (tokens?.refresh) {
      await authApi.logout(tokens.refresh).catch(() => {});
    }
    setStoredTokens(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        guestLocation,
        setGuestLocation,
        setAuthSession,
        refreshUser,
        switchRole,
        logout,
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
