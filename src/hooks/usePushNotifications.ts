import { useCallback, useEffect, useState } from 'react';
import { useAuthGate } from '../context/AuthGateContext';
import { useLoveApp } from '../context/LoveAppContext';
import {
  getCurrentPushSubscription,
  isPushSupported,
  subscribeDeviceToPush,
  syncPushPersonaIfSubscribed,
  unsubscribeDeviceFromPush,
} from '../services/pushNotificationService';
import { invokeSendPushDb } from '../services/supabaseRepository';
import { usePwaInstall } from './usePwaInstall';

export function usePushNotifications() {
  const { spaceId, showToast } = useLoveApp();
  const { isUnlocked, activePersona, passcodeHash } = useAuthGate();
  const { isIos, isStandalone } = usePwaInstall();

  const [supported, setSupported] = useState<boolean>(() => isPushSupported());
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const needsIosHomeScreen = isIos && !isStandalone;
  const subscriptionPersona: 'gia_huy' | 'thanh_yen' | 'viewer' = isUnlocked
    ? activePersona
    : 'viewer';

  const refreshStatus = useCallback(async () => {
    const nextSupported = isPushSupported();
    setSupported(nextSupported);
    if (typeof Notification !== 'undefined') {
      setPermission(Notification.permission);
    }
    if (!nextSupported) {
      setIsSubscribed(false);
      return;
    }

    try {
      const sub = await getCurrentPushSubscription();
      setIsSubscribed(Boolean(sub));
    } catch {
      setIsSubscribed(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus, spaceId]);

  useEffect(() => {
    if (!spaceId || !isSubscribed || !supported) return;
    syncPushPersonaIfSubscribed(spaceId, subscriptionPersona).catch(() => {});
  }, [isSubscribed, spaceId, subscriptionPersona, supported]);

  const enableNotifications = useCallback(async () => {
    if (!spaceId) {
      showToast('Chưa kết nối được không gian cặp đôi.', 'error');
      return;
    }
    setIsBusy(true);
    try {
      await subscribeDeviceToPush(spaceId, subscriptionPersona);
      setIsSubscribed(true);
      if (typeof Notification !== 'undefined') {
        setPermission(Notification.permission);
      }
      showToast('Đã bật thông báo đẩy cho thiết bị này!', 'success');
    } catch (err) {
      if (typeof Notification !== 'undefined') {
        setPermission(Notification.permission);
      }
      showToast(
        err instanceof Error ? err.message : 'Không bật được thông báo đẩy.',
        'error',
      );
    } finally {
      setIsBusy(false);
    }
  }, [showToast, spaceId, subscriptionPersona]);

  const disableNotifications = useCallback(async () => {
    setIsBusy(true);
    try {
      await unsubscribeDeviceFromPush(spaceId);
      setIsSubscribed(false);
      showToast('Đã tắt thông báo đẩy trên thiết bị này.', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không tắt được thông báo đẩy.',
        'error',
      );
    } finally {
      setIsBusy(false);
    }
  }, [showToast, spaceId]);

  const sendTestNotification = useCallback(async () => {
    if (!spaceId || !passcodeHash) {
      showToast('Hãy mở khóa không gian viết để gửi thử thông báo.', 'info');
      return;
    }
    setIsBusy(true);
    try {
      const result = await invokeSendPushDb(passcodeHash, {
        spaceId,
        title: 'Yêu Mỗi Ngày',
        body: 'Thử nghiệm thông báo thành công — thiết bị của bạn đã sẵn sàng nhận lời nhắn!',
        url: '/',
        tag: 'yeu-moi-ngay-test',
      });
      if (result.totalTargets === 0) {
        showToast('Chưa có thiết bị nào đăng ký nhận thông báo.', 'info');
      } else {
        showToast(`Đã gửi thông báo thử tới ${result.sent}/${result.totalTargets} thiết bị.`, 'success');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không gửi được thông báo thử.',
        'error',
      );
    } finally {
      setIsBusy(false);
    }
  }, [passcodeHash, showToast, spaceId]);

  return {
    supported,
    permission,
    isSubscribed,
    isBusy,
    isUnlocked,
    needsIosHomeScreen,
    enableNotifications,
    disableNotifications,
    sendTestNotification,
  };
}
