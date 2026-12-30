export const DAY = 1440;
export const MAX_MINUTE = 1800;
export const WEDDING_TIME_ZONE = 'America/Cancun';

export const WEDDING_DAYS = [
  '2027-03-29', '2027-03-30', '2027-03-31', '2027-04-01', '2027-04-02',
  '2027-04-03', '2027-04-04', '2027-04-05', '2027-04-06',
];

function clock(min: number) {
  const m = ((min % DAY) + DAY) % DAY;
  const h24 = Math.floor(m / 60);
  return { h: h24 % 12 || 12, mm: String(m % 60).padStart(2, '0'), suffix: h24 >= 12 ? 'PM' : 'AM' };
}

export function formatTime(min: number): string {
  const { h, mm, suffix } = clock(min);
  return `${h}:${mm} ${suffix}`;
}

/** "8 PM", "8:30 PM" */
export function formatShortTime(min: number): string {
  const { h, mm, suffix } = clock(min);
  return mm === '00' ? `${h} ${suffix}` : `${h}:${mm} ${suffix}`;
}

export function formatRange(start: number | null, end: number | null): string {
  if (start === null) return 'Anytime';
  if (end === null) return formatShortTime(start);
  const a = clock(start);
  const b = clock(end);
  const left = a.suffix === b.suffix && Math.floor(start / 720) === Math.floor(end / 720) ? formatShortTime(start).replace(` ${a.suffix}`, '') : formatShortTime(start);
  return `${left}–${formatShortTime(end)}`;
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function toTimeInput(min: number | null): string {
  if (min === null) return '';
  const m = ((min % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function fromTimeInput(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** An end time at or before the start that lands in the early morning means the next day. */
export function resolveEnd(start: number | null, end: number | null): number | null {
  if (start === null || end === null) return end;
  if (end <= start && end + DAY <= MAX_MINUTE) return end + DAY;
  return end;
}

/** Keep the same length when the start moves. */
export function moveStart(prevStart: number | null, prevEnd: number | null, nextStart: number | null): number | null {
  if (nextStart === null || prevEnd === null) return null;
  if (prevStart === null || prevEnd <= prevStart) return resolveEnd(nextStart, prevEnd % DAY);
  return Math.min(nextStart + (prevEnd - prevStart), MAX_MINUTE);
}

const toUtc = (date: string) => new Date(`${date}T00:00:00Z`);

export function formatDay(date: string, style: 'short' | 'long' = 'short'): string {
  const options: Intl.DateTimeFormatOptions = style === 'long'
    ? { weekday: 'long', month: 'long', day: 'numeric' }
    : { weekday: 'short', month: 'short', day: 'numeric' };
  return toUtc(date).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

/** "Feb 1" */
export const formatDate = (date: string) => formatDay(date).replace(/^\w+, /, '');

export function dayParts(date: string) {
  const d = toUtc(date);
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    month: d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
    day: d.getUTCDate(),
  };
}

export function absoluteMinute(date: string, min: number): number {
  return toUtc(date).getTime() / 60000 + min;
}

export function addDays(date: string, days: number): string {
  return new Date(toUtc(date).getTime() + days * 86400000).toISOString().slice(0, 10);
}

/** Current date and minute at the venue. */
export function venueNow(now: Date = new Date()): { date: string; min: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WEDDING_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, min: Number(get('hour')) * 60 + Number(get('minute')) };
}

export function defaultDay(now: Date = new Date()): string {
  const { date } = venueNow(now);
  return WEDDING_DAYS.includes(date) ? date : '2027-04-03';
}

export const PERIODS = [
  { key: 'morning', label: 'Morning', from: 0 },
  { key: 'afternoon', label: 'Afternoon', from: 720 },
  { key: 'evening', label: 'Evening', from: 1020 },
  { key: 'late', label: 'After midnight', from: DAY },
] as const;
export type PeriodKey = (typeof PERIODS)[number]['key'];

export function periodOf(min: number): PeriodKey {
  if (min < 720) return 'morning';
  if (min < 1020) return 'afternoon';
  if (min < DAY) return 'evening';
  return 'late';
}
