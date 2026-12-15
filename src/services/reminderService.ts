import { LoveReminder } from '../types/app';
import { formatDisplayDate, getLocalDateKey } from './dateCalculator';
import { buildPushSnippet } from './pushNotificationService';

export function getCurrentTimeHHmm(now: Date = new Date()): string {
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function resolveInitialTargetDate(timeHHmm: string, now: Date = new Date()): string {
  const todayKey = getLocalDateKey(now);
  const currentHHmm = getCurrentTimeHHmm(now);
  if (timeHHmm > currentHHmm) {
    return todayKey;
  }
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return getLocalDateKey(tomorrow);
}

export function isReminderDueAt(reminder: LoveReminder, now: Date = new Date()): boolean {
  if (!reminder.enabled) return false;
  const dateKey = getLocalDateKey(now);
  if (reminder.lastTriggeredDate === dateKey) return false;

  const currentHHmm = getCurrentTimeHHmm(now);
  if (reminder.time !== currentHHmm) return false;

  if (reminder.repeatDaily) {
    return true;
  }
  return reminder.targetDate === dateKey;
}

export function describeReminderSchedule(reminder: LoveReminder, now: Date = new Date()): string {
  if (!reminder.enabled) {
    return reminder.repeatDaily ? 'Đang tạm tắt' : 'Đã xong (tự tắt)';
  }
  const todayKey = getLocalDateKey(now);
  const currentHHmm = getCurrentTimeHHmm(now);

  if (reminder.repeatDaily) {
    const alreadyRanToday = reminder.lastTriggeredDate === todayKey;
    const isUpcomingToday = !alreadyRanToday && reminder.time >= currentHHmm;
    return isUpcomingToday ? `Hôm nay · ${reminder.time}` : `Ngày mai · ${reminder.time}`;
  }

  if (reminder.targetDate === todayKey) {
    return `Hôm nay · ${reminder.time}`;
  }

  const tomorrow = getLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  if (reminder.targetDate === tomorrow) {
    return `Ngày mai · ${reminder.time}`;
  }

  return `${formatDisplayDate(reminder.targetDate)} · ${reminder.time}`;
}

export function buildReminderPushPayload(reminder: LoveReminder, dateKey: string) {
  return {
    title: `Nhắc nhở lúc ${reminder.time}`,
    body: buildPushSnippet(reminder.title),
    tag: `reminder-${reminder.id}-${dateKey}`,
  };
}

function resolveNotificationAssetUrl(assetPath: string): string {
  if (
    typeof window !== 'undefined' &&
    window.location?.origin &&
    window.location.origin !== 'null'
  ) {
    return `${window.location.origin}${assetPath}`;
  }
  return assetPath;
}

export function buildBrowserNotificationOptions(payload: {
  body: string;
  tag: string;
}): NotificationOptions {
  return {
    body: payload.body,
    icon: resolveNotificationAssetUrl('/icons/icon-192.png'),
    badge: resolveNotificationAssetUrl('/icons/badge-96.png'),
    tag: payload.tag,
  };
}

export async function showBrowserNotification(payload: {
  title: string;
  body: string;
  tag: string;
}): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options = buildBrowserNotificationOptions(payload);

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration('/sw.js')) ??
        (await navigator.serviceWorker.getRegistration());
      if (reg) {
        await reg.showNotification(payload.title, options);
        return;
      }
    }
    new Notification(payload.title, options);
  } catch {
    // Ignore browser notification constraints when inactive
  }
}

export async function showLocalReminderNotification(
  reminder: LoveReminder,
  dateKey: string,
): Promise<void> {
  await showBrowserNotification(buildReminderPushPayload(reminder, dateKey));
}
