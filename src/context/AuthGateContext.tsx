import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { verifyPasscode } from '../services/cryptoService';
import { PersonaId } from '../types/app';

const SESSION_UNLOCKED_KEY = 'ymn_write_unlocked';
const SESSION_PERSONA_KEY = 'ymn_active_persona';

interface AuthGateContextValue {
  isUnlocked: boolean;
  activePersona: PersonaId;
  isPasscodeModalOpen: boolean;
  openPasscodeModal: () => void;
  closePasscodeModal: () => void;
  switchPersona: (persona: PersonaId) => void;
  unlockWithPasscode: (passcode: string, storedHash: string, persona?: PersonaId) => Promise<boolean>;
  lock: () => void;
  requireWriteAccess: (action: () => void) => void;
}

const AuthGateContext = createContext<AuthGateContextValue | null>(null);

function readSessionBool(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function readSessionPersona(): PersonaId {
  try {
    const val = sessionStorage.getItem(SESSION_PERSONA_KEY);
    return val === 'thanh_yen' ? 'thanh_yen' : 'gia_huy';
  } catch {
    return 'gia_huy';
  }
}

export interface AuthGateProviderProps {
  readonly children: React.ReactNode;
}

export function AuthGateProvider({ children }: AuthGateProviderProps) {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => readSessionBool(SESSION_UNLOCKED_KEY));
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
      // Ignore storage errors in restricted browsing modes
    }
  }, []);

  const unlockWithPasscode = useCallback(
    async (passcode: string, storedHash: string, persona?: PersonaId): Promise<boolean> => {
      const valid = await verifyPasscode(passcode, storedHash);
      if (!valid) return false;

      setIsUnlocked(true);
      try {
        sessionStorage.setItem(SESSION_UNLOCKED_KEY, 'true');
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
    try {
      sessionStorage.setItem(SESSION_UNLOCKED_KEY, 'false');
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
        isPasscodeModalOpen,
        openPasscodeModal,
        closePasscodeModal,
        switchPersona,
        unlockWithPasscode,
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
