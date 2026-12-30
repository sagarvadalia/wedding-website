export const SCHEDULE_CATEGORIES = [
  'Travel', 'Prep & beauty', 'Dance', 'Ritual', 'Food & drink',
  'Party', 'Logistics', 'Rest & buffer', 'Photos',
] as const;
export type ScheduleCategory = (typeof SCHEDULE_CATEGORIES)[number];

export const PUJA_LISTS = ['Graha Shanti', 'Wedding'] as const;
export type PujaList = (typeof PUJA_LISTS)[number];

/** Latest minute an item may run to: 6:00 AM the following morning. */
export const MAX_MINUTE = 1800;
export const MINUTES_PER_DAY = 1440;
export const PERSON_COLOR_COUNT = 10;

export interface Timing {
  eventId: string | null;
  date: string | null;
  startMin: number | null;
  endMin: number | null;
  dueDate?: string | null;
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function eventTimingError(startMin: number, endMin: number): string | null {
  if (startMin < 0 || startMin >= MINUTES_PER_DAY) return 'Start time must be within the day';
  if (endMin > MAX_MINUTE) return 'End time cannot be later than 6:00 AM the next day';
  if (endMin <= startMin) return 'End time must be after start time';
  return null;
}

export function taskTimingError(t: Timing): string | null {
  if (t.startMin === null) {
    return t.endMin === null ? null : 'Add a start time before an end time';
  }
  if (t.date === null && t.eventId === null) return 'Pick a day before adding a time';
  if (t.startMin < 0 || t.startMin >= MAX_MINUTE) return 'Start time is out of range';
  if ((t.eventId === null || t.dueDate) && t.startMin >= MINUTES_PER_DAY) return 'Start time must be within the day';
  if (t.endMin === null) return null;
  if (t.endMin > MAX_MINUTE) return 'End time cannot be later than 6:00 AM the next day';
  if (t.endMin <= t.startMin) return 'End time must be after start time';
  return null;
}

/** A task linked to an event takes its day from that event. */
export function normalizeTiming(t: Timing): Timing {
  return t.eventId === null ? t : { ...t, date: null };
}

/** Shift a linked task's own time along with its event, staying inside the allowed range. */
export function shiftTiming(
  startMin: number,
  endMin: number | null,
  delta: number,
): { startMin: number; endMin: number | null } {
  const duration = endMin === null ? 0 : endMin - startMin;
  const latest = endMin === null ? MAX_MINUTE - 1 : MAX_MINUTE - duration;
  const next = Math.min(Math.max(startMin + delta, 0), latest);
  return { startMin: next, endMin: endMin === null ? null : next + duration };
}

export function personKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** A due date only applies to linked tasks, and a follow-up only while waiting on someone. */
export function normalizeTask<T extends Timing & { waitingOn?: string; followUpDate?: string | null }>(t: T): T {
  return {
    ...t,
    ...normalizeTiming(t),
    ...(t.eventId === null && t.dueDate ? { dueDate: null } : {}),
    ...(t.waitingOn === '' && t.followUpDate ? { followUpDate: null } : {}),
  };
}
