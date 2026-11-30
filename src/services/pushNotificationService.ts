import { PersonaId } from '../types/app';
import {
  getVapidPublicKeyDb,
  invokeSendPushDb,
  removePushSubscriptionDb,
  SendPushResult,
  upsertPushSubscriptionDb,
} from './supabaseRepository';

export const FALLBACK_VAPID_PUBLIC_KEY =
  'BPJrbyT1m746iJbN34cmQOUEC7ySqatVXkGd7qBH6AUmMddJhqKbwPi6LxW7bNDNIJQNSt1rEJIfUX4R8LI4agQ';

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Unknown device';
  const ua = navigator.userAgent;
  if (/iPad/.test(ua)) return 'iPad Safari PWA';
  if (/iPhone|iPod/.test(ua)) return 'iPhone Safari PWA';
  if (/Android/.test(ua)) return 'Android Chrome';
  if (/Edg\//.test(ua)) return 'Desktop Edge';
  if (/Chrome\//.test(ua)) return 'Desktop Chrome';
  if (/Safari\//.test(ua)) return 'Mac Safari';
  return 'Web Browser';
}

export function buildPushSnippet(text: string, maxLength = 90): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLength) return compact;
  return `${compact.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}

export function buildMusicPushPayload(senderName: string, trackTitle: string) {
  return {
    title: `${senderName} đang nghe nhạc`,
    body: `Đang phát: ${buildPushSnippet(trackTitle)}`,
    tag: 'music-playing',
  };
}

export function buildMomentPushPayload(
  senderName: string,
  title: string,
  story?: string,
  hasPhoto = false,
) {
  const cleanTitle = title.trim();
  const cleanStory = story?.trim() ?? '';
  const summary = cleanStory ? `${cleanTitle} — ${cleanStory}` : cleanTitle;
  const bodyPrefix = hasPhoto ? '[Ảnh mới] ' : '';

  return {
    title: `${senderName} vừa đăng khoảnh khắc mới`,
    body: `${bodyPrefix}${buildPushSnippet(summary)}`,
    tag: 'memory-added',
  };
}

async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration('/sw.js');
  if (!reg) {
    reg = await navigator.serviceWorker.getRegistration();
  }
  if (!reg) {
    reg = await navigator.serviceWorker.register('/sw.js');
  }
  return navigator.serviceWorker.ready;
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg =
    (await navigator.serviceWorker.getRegistration('/sw.js')) ??
    (await navigator.serviceWorker.getRegistration());
  if (!reg) return null;
  return reg.pushManager.getSubscription();
}

export async function getCurrentPushEndpoint(): Promise<string | null> {
  const sub = await getCurrentPushSubscription();
  return sub?.endpoint ?? null;
}

export async function subscribeDeviceToPush(
  spaceId: string,
  persona: 'gia_huy' | 'thanh_yen' | 'viewer',
): Promise<PushSubscription> {
  if (!isPushSupported()) {
    throw new Error('Trình duyệt hiện tại chưa hỗ trợ Web Push.');
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    throw new Error('Bạn chưa cấp quyền hiển thị thông báo cho trình duyệt.');
  }

  const registration = await ensureServiceWorkerRegistration();
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    let vapidKey = FALLBACK_VAPID_PUBLIC_KEY;
    try {
      const serverKey = await getVapidPublicKeyDb(spaceId);
      if (serverKey) vapidKey = serverKey;
    } catch {
      // Fallback to bundled public key if RPC is temporarily unreachable
    }

    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });
  }

  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!subscription.endpoint || !p256dh || !auth) {
    throw new Error('Không lấy được khóa đăng ký push từ trình duyệt.');
  }

  await upsertPushSubscriptionDb({
    spaceId,
    persona,
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    deviceLabel: getDeviceLabel(),
  });

  return subscription;
}

export async function syncPushPersonaIfSubscribed(
  spaceId: string,
  persona: 'gia_huy' | 'thanh_yen' | 'viewer',
): Promise<void> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return;
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!subscription.endpoint || !p256dh || !auth) return;

  await upsertPushSubscriptionDb({
    spaceId,
    persona,
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    deviceLabel: getDeviceLabel(),
  });
}

export async function unsubscribeDeviceFromPush(spaceId: string | null): Promise<void> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return;

  if (spaceId) {
    await removePushSubscriptionDb(spaceId, subscription.endpoint);
  }
  await subscription.unsubscribe();
}

export async function notifyPartnerDevices(params: {
  spaceId: string | null;
  passcodeHash: string | null;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  senderPersona?: PersonaId;
}): Promise<SendPushResult | null> {
  if (!params.spaceId || !params.passcodeHash) return null;

  let senderEndpoint: string | undefined;
  try {
    senderEndpoint = (await getCurrentPushEndpoint()) ?? undefined;
  } catch {
    senderEndpoint = undefined;
  }

  return invokeSendPushDb(params.passcodeHash, {
    spaceId: params.spaceId,
    title: params.title,
    body: params.body,
    url: params.url,
    tag: params.tag,
    senderPersona: params.senderPersona,
    senderEndpoint,
  });
}
