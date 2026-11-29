import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { hashPasscode, verifyPasscode } from '../services/cryptoService';
import { verifyPasscodeOnSupabase } from '../services/supabaseRepository';
import { PersonaId } from '../types/app';

const SESSION_UNLOCKED_KEY = 'ymn_write_unlocked';
const SESSION_PERSONA_KEY = 'ymn_active_persona';
const SESSION_PASSCODE_HASH_KEY = 'ymn_passcode_hash';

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

function readSessionString(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function readSessionPersona(): PersonaId {
  return readSessionString(SESSION_PERSONA_KEY) === 'thanh_yen' ? 'thanh_yen' : 'gia_huy';
}

export interface AuthGateProviderProps {
  readonly children: React.ReactNode;
}

export function AuthGateProvider({ children }: AuthGateProviderProps) {
  const [passcodeHash, setPasscodeHash] = useState<string | null>(() =>
    readSessionString(SESSION_PASSCODE_HASH_KEY),
  );
  const [isUnlocked, setIsUnlocked] = useState<boolean>(
    () =>
      readSessionString(SESSION_UNLOCKED_KEY) === 'true' &&
      Boolean(readSessionString(SESSION_PASSCODE_HASH_KEY)),
  );
  const [activePersona, setActivePersona] = useState<PersonaId>(() => readSessionPersona());
  const [isPasscodeModalOpen, setIsPasscodeModalOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const openPasscodeModal = useCallback(() => {
    setIsPasscodeModalOpen(true);
  }, []);

  const closePasscodeModal = useCallback(() => {
    pendingActionRef.current = null;
    setIsPasscodeModalOpen(false);
  }, []);

  const switchPersona = useCallback((persona: PersonaId) => {
    setActivePersona(persona);
    try {
      sessionStorage.setItem(SESSION_PERSONA_KEY, persona);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateSessionPasscodeHash = useCallback((newHash: string) => {
    setPasscodeHash(newHash);
    try {
      sessionStorage.setItem(SESSION_PASSCODE_HASH_KEY, newHash);
    } catch {
      // Ignore
    }
  }, []);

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

      setIsUnlocked(true);
      setPasscodeHash(candidateHash);
      try {
        sessionStorage.setItem(SESSION_UNLOCKED_KEY, 'true');
        sessionStorage.setItem(SESSION_PASSCODE_HASH_KEY, candidateHash);
      } catch {
        // Ignore
      }

      if (persona) {
        switchPersona(persona);
      }

      setIsPasscodeModalOpen(false);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      pending?.();
      return true;
    },
    [switchPersona],
  );

  const lock = useCallback(() => {
    setIsUnlocked(false);
    setPasscodeHash(null);
    try {
      sessionStorage.setItem(SESSION_UNLOCKED_KEY, 'false');
      sessionStorage.removeItem(SESSION_PASSCODE_HASH_KEY);
    } catch {
      // Ignore
    }
  }, []);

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
