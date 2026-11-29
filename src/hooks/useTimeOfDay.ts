import { useEffect, useState } from 'react';
import { getLocalDateKey } from '../services/dateCalculator';

export function useTimeOfDay(): { now: Date; todayKey: string } {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const sync = () => setNow(new Date());
    const interval = window.setInterval(sync, 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        sync();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return {
    now,
    todayKey: getLocalDateKey(now),
  };
}
