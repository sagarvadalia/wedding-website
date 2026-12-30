import type { PersonalSchedule } from './types';

const KEY = 'my-tasks-link';
const CACHE = 'my-tasks-cache';
let token: string | null = null;

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* storage unavailable */ }
}

/**
 * Moves the private token out of the address bar and remembers it on this
 * device. Imported before analytics start so the token is never recorded as
 * part of a URL.
 */
export function capturePersonalToken(): string | null {
  if (window.location.pathname.replace(/\/$/, '') !== '/my-tasks') return null;
  const fromHash = window.location.hash.slice(1);
  if (fromHash) {
    if (read(KEY) !== fromHash) write(CACHE, null);
    token = fromHash;
    window.history.replaceState(window.history.state, '', '/my-tasks');
    write(KEY, fromHash);
  } else if (!token) {
    token = read(KEY);
  }
  return token;
}

export function forgetPersonalToken() {
  token = null;
  write(KEY, null);
  write(CACHE, null);
}

export const cachePersonalSchedule = (schedule: PersonalSchedule) => write(CACHE, JSON.stringify(schedule));

function isSchedule(value: unknown): value is PersonalSchedule {
  if (typeof value !== 'object' || value === null) return false;
  return 'name' in value && typeof value.name === 'string'
    && ['events', 'tasks', 'pujaItems', 'contacts'].every((k) => Array.isArray(Reflect.get(value, k)));
}

/** The last copy seen on this device, for when the connection drops. */
export function cachedPersonalSchedule(): PersonalSchedule | null {
  try {
    const value: unknown = JSON.parse(read(CACHE) ?? 'null');
    return isSchedule(value) ? value : null;
  } catch {
    return null;
  }
}

capturePersonalToken();
