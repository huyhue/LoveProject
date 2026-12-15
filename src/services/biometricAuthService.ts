import { PersonaId } from '../types/app';
import { getDeviceLabel } from './pushNotificationService';

export const BIOMETRIC_STORAGE_KEY = 'ymn_biometric_passkey_v1';
const DEFAULT_SPACE_KEY = '__default__';

export interface StoredBiometricCredential {
  spaceId: string;
  credentialId: string;
  persona: PersonaId;
  passcodeHash: string;
  deviceLabel: string;
  createdAt: string;
}

export interface BiometricAuthResult {
  credentialId: string;
  persona: PersonaId;
  passcodeHash: string;
}

export function base64UrlEncode(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(encoded: string): Uint8Array {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function resolveSpaceStorageKey(spaceId: string | null | undefined): string {
  const clean = spaceId?.trim();
  return clean || DEFAULT_SPACE_KEY;
}

function readCredentialStore(): Record<string, StoredBiometricCredential> {
  try {
    const raw = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, StoredBiometricCredential>;
  } catch {
    return {};
  }
}

function writeCredentialStore(store: Record<string, StoredBiometricCredential>): void {
  try {
    if (Object.keys(store).length === 0) {
      localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
      return;
    }
    localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
}

export function getStoredBiometricCredential(
  spaceId: string | null | undefined,
): StoredBiometricCredential | null {
  const store = readCredentialStore();
  const key = resolveSpaceStorageKey(spaceId);
  const match = store[key] ?? store[DEFAULT_SPACE_KEY];
  if (
    !match ||
    typeof match.credentialId !== 'string' ||
    !match.credentialId ||
    typeof match.passcodeHash !== 'string' ||
    !match.passcodeHash
  ) {
    return null;
  }
  return {
    ...match,
    persona: match.persona === 'thanh_yen' ? 'thanh_yen' : 'gia_huy',
  };
}

export function saveStoredBiometricCredential(cred: StoredBiometricCredential): void {
  const store = readCredentialStore();
  store[resolveSpaceStorageKey(cred.spaceId)] = cred;
  writeCredentialStore(store);
}

export function updateStoredBiometricHash(
  spaceId: string | null | undefined,
  nextPasscodeHash: string,
): void {
  const existing = getStoredBiometricCredential(spaceId);
  if (!existing) return;
  saveStoredBiometricCredential({
    ...existing,
    passcodeHash: nextPasscodeHash,
  });
}

export function clearStoredBiometricCredential(spaceId: string | null | undefined): void {
  const store = readCredentialStore();
  delete store[resolveSpaceStorageKey(spaceId)];
  if (!spaceId) {
    delete store[DEFAULT_SPACE_KEY];
  }
  writeCredentialStore(store);
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext !== false &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function'
  );
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
      return true;
    }
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getBiometricLabel(): string {
  if (typeof navigator === 'undefined') return 'Face ID / Vân tay';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'Face ID / Touch ID';
  if (/Android/i.test(ua)) return 'Vân tay / Khuôn mặt';
  if (/Mac/i.test(ua)) return 'Touch ID';
  return 'Face ID / Vân tay';
}

export function formatWebAuthnError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : '';
  if (name === 'NotAllowedError') {
    return 'Bạn đã hủy xác thực sinh trắc học hoặc hết thời gian chờ.';
  }
  if (name === 'SecurityError') {
    return 'Cần chạy trên kết nối HTTPS (hoặc localhost) để dùng Face ID / Vân tay.';
  }
  if (name === 'InvalidStateError') {
    return 'Thiết bị đã có khóa sinh trắc học cho tài khoản này.';
  }
  if (name === 'NotSupportedError') {
    return 'Thiết bị hoặc trình duyệt này chưa hỗ trợ mở khóa sinh trắc học.';
  }
  return message || 'Không thể xác thực sinh trắc học trên thiết bị này.';
}

export function verifyAssertionData(params: {
  assertion: AuthenticatorAssertionResponse;
  expectedChallengeB64: string;
  expectedOrigin?: string;
}): boolean {
  const { assertion, expectedChallengeB64, expectedOrigin } = params;

  try {
    const clientJsonText = new TextDecoder().decode(assertion.clientDataJSON);
    const clientData = JSON.parse(clientJsonText) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };

    if (clientData.type !== 'webauthn.get') return false;
    if (clientData.challenge !== expectedChallengeB64) return false;
    if (
      expectedOrigin &&
      expectedOrigin !== 'null' &&
      clientData.origin &&
      clientData.origin !== expectedOrigin
    ) {
      return false;
    }

    const authBytes = new Uint8Array(assertion.authenticatorData);
    // WebAuthn authenticatorData is at least 37 bytes (32 rpIdHash + 1 flags + 4 signCount)
    if (authBytes.byteLength < 37) return false;

    const flags = authBytes[32];
    const userPresent = (flags & 0x01) !== 0;
    const userVerified = (flags & 0x04) !== 0;
    return userPresent && userVerified;
  } catch {
    return false;
  }
}

export async function registerBiometricPasskey(params: {
  spaceId: string | null;
  persona: PersonaId;
  personaName: string;
  passcodeHash: string;
}): Promise<StoredBiometricCredential> {
  if (!isWebAuthnSupported()) {
    throw new Error('Trình duyệt hoặc kết nối hiện tại chưa hỗ trợ Face ID / Vân tay (WebAuthn).');
  }

  // Generate challenge synchronously before calling credentials.create() to preserve user gesture on iOS Safari
  const challengeBytes = new Uint8Array(32);
  crypto.getRandomValues(challengeBytes);

  const userIdBytes = new TextEncoder().encode(
    `${resolveSpaceStorageKey(params.spaceId)}:${params.persona}`,
  );
  const rpId =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : undefined;

  let created: Credential | null;
  try {
    created = await navigator.credentials.create({
      publicKey: {
        challenge: toExactArrayBuffer(challengeBytes),
        rp: {
          name: 'Yêu Mỗi Ngày',
          ...(rpId ? { id: rpId } : {}),
        },
        user: {
          id: toExactArrayBuffer(userIdBytes),
          name: `${params.personaName} · Yêu Mỗi Ngày`,
          displayName: params.personaName,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256 (Apple Secure Enclave & Android Keystore)
          { type: 'public-key', alg: -257 }, // RS256 fallback
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          requireResidentKey: false,
          userVerification: 'required',
        },
        attestation: 'none',
        timeout: 60_000,
      },
    });
  } catch (err) {
    throw new Error(formatWebAuthnError(err));
  }

  const pkCred = created as PublicKeyCredential | null;
  if (!pkCred?.rawId) {
    throw new Error('Không nhận được khóa sinh trắc học từ thiết bị.');
  }

  const record: StoredBiometricCredential = {
    spaceId: resolveSpaceStorageKey(params.spaceId),
    credentialId: base64UrlEncode(pkCred.rawId),
    persona: params.persona,
    passcodeHash: params.passcodeHash,
    deviceLabel: getDeviceLabel(),
    createdAt: new Date().toISOString(),
  };
  saveStoredBiometricCredential(record);
  return record;
}

export async function authenticateWithBiometricPasskey(
  spaceId: string | null,
): Promise<BiometricAuthResult> {
  if (!isWebAuthnSupported()) {
    throw new Error('Trình duyệt hiện tại chưa hỗ trợ Face ID / Vân tay.');
  }

  const stored = getStoredBiometricCredential(spaceId);
  if (!stored) {
    throw new Error('Thiết bị này chưa bật mở khóa Face ID / Vân tay.');
  }

  // Generate challenge synchronously before credentials.get() to preserve user gesture on iOS Safari
  const challengeBytes = new Uint8Array(32);
  crypto.getRandomValues(challengeBytes);
  const expectedChallengeB64 = base64UrlEncode(challengeBytes);
  const rpId =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : undefined;

  let assertionCred: Credential | null;
  try {
    assertionCred = await navigator.credentials.get({
      publicKey: {
        challenge: toExactArrayBuffer(challengeBytes),
        ...(rpId ? { rpId } : {}),
        allowCredentials: [
          {
            id: toExactArrayBuffer(base64UrlDecode(stored.credentialId)),
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
  } catch (err) {
    throw new Error(formatWebAuthnError(err));
  }

  const pkCred = assertionCred as PublicKeyCredential | null;
  const response = pkCred?.response as AuthenticatorAssertionResponse | undefined;
  if (!pkCred?.rawId || !response?.clientDataJSON || !response?.authenticatorData) {
    throw new Error('Phản hồi xác thực sinh trắc học không hợp lệ.');
  }

  const returnedId = base64UrlEncode(pkCred.rawId);
  if (returnedId !== stored.credentialId) {
    throw new Error('Khóa sinh trắc học không khớp với thiết bị đã đăng ký.');
  }

  const expectedOrigin = typeof window !== 'undefined' ? window.location?.origin : undefined;
  const validAssertion = verifyAssertionData({
    assertion: response,
    expectedChallengeB64,
    expectedOrigin,
  });
  if (!validAssertion) {
    throw new Error('Xác minh chữ ký sinh trắc học chưa hợp lệ (thiếu User Verified).');
  }

  return {
    credentialId: stored.credentialId,
    persona: stored.persona,
    passcodeHash: stored.passcodeHash,
  };
}
