import { PERIODS, formatDuration, formatRange, formatShortTime, periodOf, type PeriodKey } from './time';
import type { ScheduleEvent } from './types';

export type Nature = 'good' | 'avoid';

export const NATURE_LABEL: Record<Nature, string> = { good: 'Auspicious', avoid: 'Inauspicious' };

const CHOGHADIYA = {
  Amrit: { nature: 'good', meaning: 'Considered the best time, suitable for anything.' },
  Shubh: { nature: 'good', meaning: 'Traditionally favored for weddings and religious ceremonies.' },
  Labh: { nature: 'good', meaning: 'A favorable time, associated with gain.' },
  Rog: { nature: 'avoid', meaning: 'Generally avoided for starting something important.' },
  Kala: { nature: 'avoid', meaning: 'Generally avoided for starting something important.' },
} as const satisfies Record<string, { nature: Nature; meaning: string }>;

export type ChoghadiyaName = keyof typeof CHOGHADIYA;

export const natureOf = (name: ChoghadiyaName): Nature => CHOGHADIYA[name].nature;
export const meaningOf = (name: ChoghadiyaName): string => CHOGHADIYA[name].meaning;

export type Timing =
  | { kind: 'window'; id: string; name: ChoghadiyaName; startMin: number; endMin: number }
  /** Only the moment one period gives way to the next is known. */
  | { kind: 'change'; id: string; from: ChoghadiyaName; name: ChoghadiyaName; startMin: number };

export type TimingWindow = Extract<Timing, { kind: 'window' }>;

const at = (h: number, m: number) => h * 60 + m;
const span = (name: ChoghadiyaName, startMin: number, endMin: number): Timing => ({ kind: 'window', id: `${name}-${startMin}`, name, startMin, endMin });

/** The windows the family picked out for each day, in Cancún time. Other hours were left unlisted. */
const TIMINGS: Record<string, Timing[]> = {
  '2027-04-03': [
    span('Shubh', at(8, 15), at(9, 47)),
    span('Rog', at(9, 47), at(11, 19)),
    span('Amrit', at(15, 55), at(17, 27)),
    { kind: 'change', id: 'Labh-1139', from: 'Kala', name: 'Labh', startMin: at(18, 59) },
  ],
  '2027-04-04': [
    span('Labh', at(9, 46), at(11, 18)),
    span('Amrit', at(11, 18), at(12, 51)),
  ],
};

export const timingsFor = (date: string | null): Timing[] => (date ? TIMINGS[date] ?? [] : []);
export const timingDays = (): string[] => Object.keys(TIMINGS);

const windowsFor = (date: string | null): TimingWindow[] => timingsFor(date).filter((t): t is TimingWindow => t.kind === 'window');

export const timingRange = (t: Timing): string => (t.kind === 'window' ? formatRange(t.startMin, t.endMin) : `From ${formatShortTime(t.startMin)}`);

/** "Shubh (auspicious) 8:15–9:47 AM" */
export function timingText(t: Timing): string {
  const label = `${t.name} (${NATURE_LABEL[natureOf(t.name)].toLowerCase()})`;
  return t.kind === 'window' ? `${label} ${timingRange(t)}` : `${label} from ${formatShortTime(t.startMin)}, when ${t.from} ends`;
}

export function windowAt(date: string | null, min: number): TimingWindow | undefined {
  return windowsFor(date).find((w) => w.startMin <= min && min < w.endMin);
}

/** Timings that touch [start, end). A missing end is a single moment. */
export function timingsTouching(date: string | null, start: number, end: number | null): Timing[] {
  const stop = end !== null && end > start ? end : start + 1;
  return timingsFor(date).filter((t) => (t.kind === 'window' ? t.startMin < stop && start < t.endMin : t.startMin >= start && t.startMin < stop));
}

export function timingBoundaries(date: string | null): number[] {
  return [...new Set(timingsFor(date).flatMap((t) => (t.kind === 'window' ? [t.startMin, t.endMin] : [t.startMin])))].sort((a, b) => a - b);
}

/* ---------- Agenda ---------- */

export type Marker = { kind: 'start' | 'end'; min: number; timing: Timing };
export type AgendaRow<S> = { kind: 'marker'; marker: Marker } | { kind: 'slot'; slot: S };

export function markersFor(date: string, timings: Timing[] = timingsFor(date)): Marker[] {
  const starts = new Set(timings.map((t) => t.startMin));
  return timings.flatMap((timing): Marker[] => {
    const list: Marker[] = [{ kind: 'start', min: timing.startMin, timing }];
    if (timing.kind === 'window' && !starts.has(timing.endMin)) list.push({ kind: 'end', min: timing.endMin, timing });
    return list;
  }).sort((a, b) => a.min - b.min);
}

/** Weave timing markers into the agenda's periods. A marker comes before a slot at the same minute. */
export function withMarkers<S extends { startMin: number }>(periods: { key: PeriodKey; label: string; slots: S[] }[], markers: Marker[]) {
  // Keep an end marker with its window when nothing inside that window falls in the later period.
  const home = (m: Marker): PeriodKey => {
    const key = periodOf(m.min);
    if (m.kind === 'start' || key === periodOf(m.timing.startMin)) return key;
    const slots = periods.find((x) => x.key === key)?.slots ?? [];
    return slots.some((s) => s.startMin < m.min) ? key : periodOf(m.timing.startMin);
  };
  return PERIODS.map((p) => {
    const slots = periods.find((x) => x.key === p.key)?.slots ?? [];
    const pending = markers.filter((m) => home(m) === p.key);
    const rows: AgendaRow<S>[] = [];
    const take = (limit: number) => {
      while (pending.length > 0 && pending[0].min <= limit) {
        const marker = pending.shift();
        if (marker) rows.push({ kind: 'marker', marker });
      }
    };
    for (const slot of slots) {
      take(slot.startMin);
      rows.push({ kind: 'slot', slot });
    }
    take(Infinity);
    return { key: p.key, label: p.label, slots, rows };
  }).filter((p) => p.rows.length > 0);
}

export const rowMinute = <S extends { startMin: number }>(row: AgendaRow<S>): number => (row.kind === 'slot' ? row.slot.startMin : row.marker.min);

/** The window a row sits inside, used to draw a continuous rail. */
export function rowWindow<S extends { startMin: number }>(date: string, row: AgendaRow<S>): TimingWindow | undefined {
  return row.kind === 'marker' && row.marker.kind === 'end' ? undefined : windowAt(date, rowMinute(row));
}

/* ---------- Relation to events ---------- */

/** "Ceremony: Swagatam" → "Swagatam", "Mandap Moorat (Shubh)" → "Mandap Moorat". */
export function shortTitle(title: string): string {
  const names = Object.keys(CHOGHADIYA).join('|');
  const trimmed = title.replace(new RegExp(`\\s*\\((?:${names})\\b[^)]*\\)`, 'i'), '').replace(/\s*\([^)]*parallel\)/i, '').replace(/^Ceremony:\s*/i, '').trim();
  return trimmed || title;
}

export function ritualsDuring(t: Timing, date: string, events: ScheduleEvent[]): ScheduleEvent[] {
  return events
    .filter((e) => e.date === date && e.category === 'Ritual' && timingsTouching(date, e.startMin, e.endMin).includes(t))
    .sort((a, b) => a.startMin - b.startMin);
}

const sameNature = (a: ChoghadiyaName, b: ChoghadiyaName) => natureOf(a) === natureOf(b);

export interface Fit { timing: Timing; text: string }

/**
 * Moments where an event crosses into or out of a window. Moving between two
 * windows of the same nature doesn't count.
 */
export function crossings(date: string | null, start: number, end: number | null): Fit[] {
  if (end === null || end <= start) return [];
  const windows = windowsFor(date);
  const out: Fit[] = [];
  for (const t of timingsTouching(date, start, end)) {
    const before = windows.find((w) => w.endMin === t.startMin);
    if (t.kind === 'change') {
      if (t.startMin > start) out.push({ timing: t, text: `${t.name} begins at ${formatShortTime(t.startMin)}` });
      continue;
    }
    if (t.startMin > start && !(before && sameNature(before.name, t.name))) {
      out.push({ timing: t, text: `${t.name} begins at ${formatShortTime(t.startMin)}` });
    }
    // A following window announces itself.
    const after = windows.find((w) => w.startMin === t.endMin);
    if (t.endMin < end && !after) {
      out.push({ timing: t, text: `${t.name} ends at ${formatShortTime(t.endMin)}` });
    }
  }
  return out;
}

/** Full explanation of how a chosen time sits against the day's timings. */
export function describeFit(date: string | null, start: number, end: number | null): Fit[] {
  const stop = end !== null && end > start ? end : null;
  return timingsTouching(date, start, stop).map((timing) => {
    const label = `${timing.name} (${NATURE_LABEL[natureOf(timing.name)].toLowerCase()})`;
    if (timing.kind === 'change') {
      return { timing, text: `${label} begins at ${formatShortTime(timing.startMin)}, when ${timing.from} ends.` };
    }
    const range = `${label}, ${timingRange(timing)}`;
    if (timing.startMin > start) {
      return { timing, text: `${range}: begins ${formatDuration(timing.startMin - start)} after this starts.` };
    }
    if (stop === null) return { timing, text: `Falls in ${range}.` };
    if (stop <= timing.endMin) return { timing, text: `Fully inside ${range}.` };
    const next = windowsFor(date).find((w) => w.startMin === timing.endMin);
    if (next && sameNature(next.name, timing.name)) return { timing, text: `Starts in ${range}.` };
    return { timing, text: `Starts in ${range}, and runs ${formatDuration(stop - timing.endMin)} past its end.` };
  });
}

/* ---------- Live ---------- */

export function liveStatus(date: string | null, now: number): { timing: Timing; text: string } | null {
  const current = windowAt(date, now);
  if (current) return { timing: current, text: `Now in ${current.name} · ${formatDuration(current.endMin - now)} left` };
  const next = timingsFor(date).find((t) => t.startMin > now);
  return next ? { timing: next, text: `${next.name} begins in ${formatDuration(next.startMin - now)}` } : null;
}

export const isPast = (t: Timing, now: number): boolean => (t.kind === 'window' ? t.endMin : t.startMin + 1) <= now;
