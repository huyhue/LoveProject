import { createClient, Session, SupabaseClient } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../../services/supabaseClient';

export interface AdminUserProfile {
  userId: string;
  email: string;
  role: 'super_admin' | 'operator';
}

export type AdminAuthStatus = 'loading' | 'unauthenticated' | 'unauthorized' | 'authenticated';

export interface AdminAuthContextValue {
  status: AdminAuthStatus;
  session: Session | null;
  accessToken: string | null;
  adminUser: AdminUserProfile | null;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

let adminAuthClient: SupabaseClient | null = null;

function getAdminAuthClient(): SupabaseClient {
  if (!adminAuthClient) {
    adminAuthClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storageKey: 'ymn_admin_auth_session',
      },
    });
  }
  return adminAuthClient;
}

export function AdminAuthProvider({ children }: { readonly children: React.ReactNode }) {
  const [status, setStatus] = useState<AdminAuthStatus>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const verifyAdminRole = useCallback(async (nextSession: Session | null) => {
    if (!nextSession?.user) {
      setSession(null);
      setAdminUser(null);
      setStatus('unauthenticated');
      return;
    }

    setSession(nextSession);
    const client = getAdminAuthClient();
    const { data, error } = await client
      .from('admin_users')
      .select('user_id, email, role, is_active')
      .eq('user_id', nextSession.user.id)
      .single();

    if (error || !data || !data.is_active) {
      setAdminUser(null);
      setAuthError('Tài khoản này chưa được cấp quyền truy cập Admin hoặc đang bị khóa.');
      setStatus('unauthorized');
      return;
    }

    setAdminUser({
      userId: data.user_id,
      email: data.email,
      role: data.role === 'operator' ? 'operator' : 'super_admin',
    });
    setAuthError(null);
    setStatus('authenticated');
  }, []);

  useEffect(() => {
    const client = getAdminAuthClient();
    let mounted = true;

    void client.auth.getSession().then(({ data }) => {
      if (mounted) {
        void verifyAdminRole(data.session ?? null);
      }
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        void verifyAdminRole(nextSession ?? null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [verifyAdminRole]);

  const signIn = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    const client = getAdminAuthClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.session) {
      setAuthError(error?.message || 'Đăng nhập Admin thất bại.');
      return false;
    }
    await verifyAdminRole(data.session);
    return true;
  }, [verifyAdminRole]);

  const signOut = useCallback(async () => {
    const client = getAdminAuthClient();
    await client.auth.signOut();
    setSession(null);
    setAdminUser(null);
    setAuthError(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      status,
      session,
      accessToken: session?.access_token ?? null,
      adminUser,
      authError,
      signIn,
      signOut,
    }),
    [status, session, adminUser, authError, signIn, signOut],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
