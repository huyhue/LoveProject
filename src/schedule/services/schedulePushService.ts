import {
  getCurrentPushSubscription,
  isPushSupported,
  subscribeDeviceToPush,
} from '../../services/pushNotificationService';

export const SCHEDULE_COUPLE_SPACE_ID = '2095731c-8d45-4d71-935c-c70f0ffe816e';

export async function isSchedulePushEnabled(): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const sub = await getCurrentPushSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function enableSchedulePreShiftPush(): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('Trình duyệt này chưa hỗ trợ Web Push Notification.');
  }
  await subscribeDeviceToPush(SCHEDULE_COUPLE_SPACE_ID, 'gia_huy');
}
