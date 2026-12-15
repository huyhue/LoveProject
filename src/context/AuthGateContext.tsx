import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  authenticateWithBiometricPasskey,
  clearStoredBiometricCredential,
  updateStoredBiometricHash,
} from '../services/biometricAuthService';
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
  unlockWithPasscode: (
    passcode: string,
    storedHash: string,
    persona?: PersonaId,
    spaceId?: string | null,
  ) => Promise<boolean>;
  unlockWithBiometric: (
    spaceId: string | null,
    storedHash: string,
  ) => Promise<{ ok: true; persona: PersonaId } | { ok: false; error: string }>;
  updateSessionPasscodeHash: (newHash: string, spaceId?: string | null) => void;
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

  const updateSessionPasscodeHash = useCallback(
    (newHash: string, spaceId?: string | null) => {
      setPasscodeHash(newHash);
      updateStoredBiometricHash(spaceId, newHash);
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

  const commitUnlockedSession = useCallback(
    (resolvedHash: string, nextPersona: PersonaId) => {
      const nextExpiry = Date.now() + AUTH_SESSION_TTL_MS;
      setIsUnlocked(true);
      setPasscodeHash(resolvedHash);
      setActivePersona(nextPersona);
      setExpiresAt(nextExpiry);
      writeAuthSession({
        unlocked: true,
        passcodeHash: resolvedHash,
        persona: nextPersona,
        expiresAt: nextExpiry,
      });

      setIsPasscodeModalOpen(false);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      pending?.();
    },
    [],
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
      commitUnlockedSession(candidateHash, nextPersona);
      return true;
    },
    [activePersona, commitUnlockedSession],
  );

  const unlockWithBiometric = useCallback(
    async (
      spaceId: string | null,
      storedHash: string,
    ): Promise<{ ok: true; persona: PersonaId } | { ok: false; error: string }> => {
      try {
        const result = await authenticateWithBiometricPasskey(spaceId);
        let valid = false;

        if (spaceId) {
          try {
            valid = await verifyPasscodeOnSupabase(spaceId, result.passcodeHash);
          } catch {
            valid = storedHash ? result.passcodeHash === storedHash : true;
          }
        } else {
          valid = storedHash ? result.passcodeHash === storedHash : true;
        }

        if (!valid) {
          clearStoredBiometricCredential(spaceId);
          return {
            ok: false,
            error: 'Mã bí mật đã thay đổi trên thiết bị khác — vui lòng nhập PIN mới và đăng ký lại sinh trắc học.',
          };
        }

        commitUnlockedSession(result.passcodeHash, result.persona);
        return { ok: true, persona: result.persona };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Không thể mở khóa bằng sinh trắc học lúc này.',
        };
      }
    },
    [commitUnlockedSession],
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
        unlockWithPasscode,
        unlockWithBiometric,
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
