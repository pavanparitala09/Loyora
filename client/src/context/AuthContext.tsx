import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  apiRequest,
  getAccessToken,
  setAccessToken,
  setActiveBusinessId,
} from '@/lib/api';
import type { UserRole } from '@fourthvisit/shared';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  phoneVerified?: boolean;
  avatarUrl?: string;
  role: UserRole;
  accountTypeSelected?: boolean;
  emailVerified: boolean;
}

export interface AuthBusiness {
  id: string;
  name: string;
  slug: string;
  category: string;
  onboardingCompleted: boolean;
}

interface AuthSessionPayload {
  user: AuthUser;
  business: AuthBusiness | null;
  businesses: AuthBusiness[];
}

interface AuthContextValue {
  user: AuthUser | null;
  business: AuthBusiness | null;
  businesses: AuthBusiness[];
  isLoading: boolean;
  setSession: (payload: AuthSessionPayload & { accessToken?: string }) => void;
  refreshSession: () => Promise<void>;
  selectBusiness: (businessId: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [business, setBusiness] = useState<AuthBusiness | null>(null);
  const [businesses, setBusinesses] = useState<AuthBusiness[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(getAccessToken()));

  function applySession(payload: AuthSessionPayload & { accessToken?: string }) {
    if (payload.accessToken) {
      setAccessToken(payload.accessToken);
    }
    setUser(payload.user);
    setBusinesses(payload.businesses ?? []);
    const active = payload.business ?? payload.businesses?.[0] ?? null;
    setBusiness(active);
    setActiveBusinessId(active?.id ?? null);
  }

  async function refreshSession() {
    try {
      const data = await apiRequest<AuthSessionPayload>('/auth/me');
      applySession(data);
    } catch {
      setAccessToken(null);
      setActiveBusinessId(null);
      setUser(null);
      setBusiness(null);
      setBusinesses([]);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (getAccessToken()) {
      void refreshSession();
    } else {
      setIsLoading(false);
    }
  }, []);

  function selectBusiness(businessId: string) {
    const found = businesses.find((b) => b.id === businessId);
    if (found) {
      setBusiness(found);
      setActiveBusinessId(found.id);
    }
  }

  async function logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    } finally {
      setAccessToken(null);
      setActiveBusinessId(null);
      setUser(null);
      setBusiness(null);
      setBusinesses([]);
      queryClient.clear();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        business,
        businesses,
        isLoading,
        setSession: applySession,
        refreshSession,
        selectBusiness,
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
