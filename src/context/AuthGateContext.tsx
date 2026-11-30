import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { hashPasscode, verifyPasscode } from '../services/cryptoService';
import { verifyPasscodeOnSupabase } from '../services/supabaseRepository';
import { PersonaId } from '../types/app';

export const AUTH_SESSION_STORAGE_KEY = 'ymn_auth_session_v1';
export const AUTH_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const LEGACY_SESSION_KEYS = ['ymn_write_unlocked', 'ymn_active_persona', 'ymn_passcode_hash'];

interface PersistedAuthSession {
  unlocked: true;
  passcodeHash: string;
  persona: PersonaId;
  expiresAt: number;
}

interface AuthGateContextValue {
  isUnlocked: boolean;
  activePersona: PersonaId;
  passcodeHash: string | null;
  isPasscodeModalOpen: boolean;
  openPasscodeModal: () => void;
  closePasscodeModal: () => void;
  switchPersona: (persona: PersonaId) => void;
  unlockWithPasscode: (
    passcode: string,
    storedHash: string,
    persona?: PersonaId,
    spaceId?: string | null,
  ) => Promise<boolean>;
  updateSessionPasscodeHash: (newHash: string) => void;
  lock: () => void;
  requireWriteAccess: (action: () => void) => void;
}

const AuthGateContext = createContext<AuthGateContextValue | null>(null);

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    for (const key of LEGACY_SESSION_KEYS) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

export function readValidAuthSession(nowMs: number = Date.now()): PersistedAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedAuthSession>;
    if (
      parsed.unlocked !== true ||
      typeof parsed.passcodeHash !== 'string' ||
      !parsed.passcodeHash ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt <= nowMs
    ) {
      clearAuthSession();
      return null;
    }
    return {
      unlocked: true,
      passcodeHash: parsed.passcodeHash,
      persona: parsed.persona === 'thanh_yen' ? 'thanh_yen' : 'gia_huy',
      expiresAt: parsed.expiresAt,
    };
  } catch {
    clearAuthSession();
    return null;
  }
}

export function writeAuthSession(session: PersistedAuthSession): void {
  try {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

export interface AuthGateProviderProps {
  readonly children: React.ReactNode;
}

export function AuthGateProvider({ children }: AuthGateProviderProps) {
  const [initialSession] = useState<PersistedAuthSession | null>(() => readValidAuthSession());
  const [passcodeHash, setPasscodeHash] = useState<string | null>(
    () => initialSession?.passcodeHash ?? null,
  );
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => Boolean(initialSession));
  const [activePersona, setActivePersona] = useState<PersonaId>(
    () => initialSession?.persona ?? 'gia_huy',
  );
  const [expiresAt, setExpiresAt] = useState<number | null>(
    () => initialSession?.expiresAt ?? null,
  );
  const [isPasscodeModalOpen, setIsPasscodeModalOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const openPasscodeModal = useCallback(() => {
    setIsPasscodeModalOpen(true);
  }, []);

  const closePasscodeModal = useCallback(() => {
    pendingActionRef.current = null;
    setIsPasscodeModalOpen(false);
  }, []);

  const lock = useCallback(() => {
    setIsUnlocked(false);
    setPasscodeHash(null);
    setExpiresAt(null);
    clearAuthSession();
  }, []);

  useEffect(() => {
    if (!isUnlocked || !expiresAt) return;
    const remainingMs = expiresAt - Date.now();
    if (remainingMs <= 0) {
      lock();
      return;
    }
    const timer = window.setTimeout(() => {
      lock();
    }, remainingMs);
    return () => window.clearTimeout(timer);
  }, [expiresAt, isUnlocked, lock]);

  const switchPersona = useCallback(
    (persona: PersonaId) => {
      setActivePersona(persona);
      if (isUnlocked && passcodeHash && expiresAt && expiresAt > Date.now()) {
        writeAuthSession({
          unlocked: true,
          passcodeHash,
          persona,
          expiresAt,
        });
      }
    },
    [expiresAt, isUnlocked, passcodeHash],
  );

  const updateSessionPasscodeHash = useCallback(
    (newHash: string) => {
      setPasscodeHash(newHash);
      if (isUnlocked) {
        const nextExpiry = expiresAt && expiresAt > Date.now() ? expiresAt : Date.now() + AUTH_SESSION_TTL_MS;
        setExpiresAt(nextExpiry);
        writeAuthSession({
          unlocked: true,
          passcodeHash: newHash,
          persona: activePersona,
          expiresAt: nextExpiry,
        });
      }
    },
    [activePersona, expiresAt, isUnlocked],
  );

  const unlockWithPasscode = useCallback(
    async (
      passcode: string,
      storedHash: string,
      persona?: PersonaId,
      spaceId?: string | null,
    ): Promise<boolean> => {
      const candidateHash = await hashPasscode(passcode);
      let valid = false;

      if (spaceId) {
        try {
          valid = await verifyPasscodeOnSupabase(spaceId, candidateHash);
        } catch {
          // Offline fallback if local hash exists
          valid = storedHash ? await verifyPasscode(passcode, storedHash) : false;
        }
      } else {
        valid = await verifyPasscode(passcode, storedHash);
      }

      if (!valid) return false;

      const nextPersona = persona ?? activePersona;
      const nextExpiry = Date.now() + AUTH_SESSION_TTL_MS;

      setIsUnlocked(true);
      setPasscodeHash(candidateHash);
      setActivePersona(nextPersona);
      setExpiresAt(nextExpiry);
      writeAuthSession({
        unlocked: true,
        passcodeHash: candidateHash,
        persona: nextPersona,
        expiresAt: nextExpiry,
      });

      setIsPasscodeModalOpen(false);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      pending?.();
      return true;
    },
    [activePersona],
  );

  const requireWriteAccess = useCallback(
    (action: () => void) => {
      if (isUnlocked) {
        action();
      } else {
        pendingActionRef.current = action;
        setIsPasscodeModalOpen(true);
      }
    },
    [isUnlocked],
  );

  return (
    <AuthGateContext.Provider
      value={{
        isUnlocked,
        activePersona,
        passcodeHash,
        isPasscodeModalOpen,
        openPasscodeModal,
        closePasscodeModal,
        switchPersona,
        unlockWithPasscode,
        updateSessionPasscodeHash,
        lock,
        requireWriteAccess,
      }}
    >
      {children}
    </AuthGateContext.Provider>
  );
}

export function useAuthGate(): AuthGateContextValue {
  const ctx = useContext(AuthGateContext);
  if (!ctx) {
    throw new Error('useAuthGate must be used inside AuthGateProvider');
  }
  return ctx;
}
