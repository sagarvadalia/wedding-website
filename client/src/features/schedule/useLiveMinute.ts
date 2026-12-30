import { useEffect, useState } from 'react';
import type { Clock } from './planning';
import { venueNow } from './time';

export function useVenueClock(): Clock {
  const [now, setNow] = useState(() => venueNow());
  useEffect(() => {
    const tick = () => setNow(venueNow());
    const timer = setInterval(tick, 20000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return now;
}

/** Current minute at the venue, or null when `date` isn't today. */
export function useLiveMinute(date: string | null): number | null {
  const now = useVenueClock();
  return now.date === date ? now.min : null;
}
