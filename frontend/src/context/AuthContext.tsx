'use client';

import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react';
import { getUserInfo } from '@/services/auth.services';
import { SESSION_INTERVALS, TOKEN_EXPIRATION } from '@/lib/tokenConstants';

export interface User {
  id: string;
  name: string;
  email?: string | null;
  image?: string | null;
  phoneNumber?: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'USER';
  profileVerified?: boolean;
  managerPermissions?: string[];
}

export interface Session {
  user: User;
  expires: string;
}

type AuthState = {
  session: Session | null;
  loading: boolean;
  refetch: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function useAuthState(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      const user = await getUserInfo();
      if (user) {
        setSession((current) => {
          const unchanged = current &&
            current.user.id === user.id &&
            current.user.name === user.name &&
            current.user.email === user.email &&
            current.user.image === user.image &&
            current.user.phoneNumber === user.phoneNumber &&
            current.user.role === user.role &&
            current.user.profileVerified === user.profileVerified &&
            JSON.stringify(current.user.managerPermissions ?? []) === JSON.stringify(user.managerPermissions ?? []);

          return unchanged ? current : {
            user,
            expires: new Date(Date.now() + TOKEN_EXPIRATION.SESSION_TOKEN * 1000).toISOString(),
          };
        });
      } else {
        setSession(null);
      }
    } catch (error) {
      console.error('Failed to load session:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();

    // Refresh session when page regains focus
    const handleFocus = () => {
      loadSession();
    };

    // Refresh session periodically (getUserInfo reads token claims, no network
    // call by default, so this is cheap and does not hit the API / rate limiter)
    const sessionRefreshInterval = setInterval(() => {
      loadSession();
    }, SESSION_INTERVALS.CHECK);

    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
      clearInterval(sessionRefreshInterval);
    };
  }, [loadSession]);

  return { session, loading, refetch: loadSession };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuthState();

  return createElement(AuthContext.Provider, { value: auth }, children);
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}