import type { ScheduleCache } from './store';
import type { ScheduleData } from './types';

const KEY = 'admin-schedule-cache-v1';
const PAGES = ['/admin', '/my-tasks'];

function isData(value: unknown): value is ScheduleData {
  return typeof value === 'object' && value !== null
    && ['events', 'tasks', 'people', 'pujaItems'].every((k) => Array.isArray(Reflect.get(value, k)));
}

/** The last schedule this device saw, for reading when the connection drops. */
export const adminCache: ScheduleCache = {
  read() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (typeof saved !== 'object' || saved === null || !('data' in saved) || !('savedAt' in saved)) return null;
      return isData(saved.data) && typeof saved.savedAt === 'number' ? { data: saved.data, savedAt: saved.savedAt } : null;
    } catch {
      return null;
    }
  },
  write(data, savedAt) {
    try {
      // A request that finishes after logout must not put the copy back.
      if (!localStorage.getItem('adminToken')) return;
      // Private links stay out of the saved copy.
      const people = data.people.map((p) => ({ ...p, shareToken: null }));
      localStorage.setItem(KEY, JSON.stringify({ data: { ...data, people }, savedAt }));
    } catch { /* storage unavailable or full */ }
  },
};

export function clearAdminCache() {
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}

/** Lets /admin and /my-tasks open without a connection. Other visitors never get a service worker. */
export function enableOffline() {
  const path = window.location.pathname.replace(/\/$/, '');
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !PAGES.includes(path)) return;
  navigator.serviceWorker.register('/schedule-sw.js', { scope: path })
    .then(() => navigator.serviceWorker.getRegistration(path))
    .then((reg) => reg?.active?.postMessage('refresh'))
    .catch(() => undefined);
}
