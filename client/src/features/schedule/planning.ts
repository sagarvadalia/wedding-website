import { natureOf, shortTitle, timingsTouching, windowAt } from './auspicious';
import { followsEvent, type ResolvedTask } from './model';
import { DAY, MAX_MINUTE, absoluteMinute } from './time';
import { PUJA_LISTS, type MoveSet, type Person, type PujaItem, type ScheduleEvent, type ScheduleTask } from './types';

export interface Clock { date: string; min: number }
interface When { date: string | null; startMin: number | null; endMin: number | null }

const nowAbs = (now: Clock) => absoluteMinute(now.date, now.min);

/** An open task is late once its time has passed, or its day has ended when it has no time. */
export function isLate(when: When, done: boolean, now: Clock): boolean {
  if (done || when.date === null) return false;
  const due = when.startMin === null ? DAY : when.endMin ?? when.startMin + 15;
  return absoluteMinute(when.date, due) <= nowAbs(now);
}

export const daysUntil = (date: string, now: Clock) => Math.round((absoluteMinute(date, 0) - absoluteMinute(now.date, 0)) / DAY);

/** Minutes since midnight of `date`, which can exceed a day for last night's events. */
export const minutesInto = (date: string, now: Clock) => nowAbs(now) - absoluteMinute(date, 0);

/* ---------- Live ---------- */

export function liveView(date: string, events: ScheduleEvent[], tasks: ResolvedTask[], now: Clock) {
  const min = minutesInto(date, now);
  const day = events.filter((e) => e.date === date).sort((a, b) => a.startMin - b.startMin);
  const current = day.filter((e) => e.startMin <= min && min < e.endMin);
  const next = day.find((e) => e.startMin > min) ?? null;
  const open = tasks.filter((r) => r.date === date && !r.task.done && r.startMin !== null);
  return {
    min, current, next,
    late: open.filter((r) => isLate(r, false, now)),
    soon: open.filter((r) => !isLate(r, false, now) && (r.startMin ?? 0) <= min + 60),
  };
}

/* ---------- Shifting ---------- */

export interface ShiftRow {
  kind: 'event' | 'task';
  id: string;
  revision: number;
  title: string;
  from: { start: number; end: number | null };
  to: { start: number; end: number | null };
  warning: string | null;
  invalid: boolean;
}

const goodWindow = (date: string, start: number, end: number) =>
  timingsTouching(date, start, end).find((t) => t.kind === 'window' && natureOf(t.name) === 'good');

function shiftWarning(e: ScheduleEvent, start: number, end: number): string | null {
  if (e.category === 'Travel') return 'Travel times usually can’t move';
  if (e.category !== 'Ritual') return null;
  const before = goodWindow(e.date, e.startMin, e.endMin);
  if (!before || before.kind !== 'window') return null;
  if (!goodWindow(e.date, start, end)) return `Moves out of ${before.name}`;
  const was = windowAt(e.date, e.startMin);
  const will = windowAt(e.date, start);
  if (was && natureOf(was.name) === 'good' && !(will && natureOf(will.name) === 'good')) return `Would start outside ${was.name}`;
  return null;
}

/**
 * Plans moving everything from `from` up to (not including) `until`.
 * With `useBuffers`, a delay is soaked up by shortening rest and buffer blocks,
 * so later events stay on time.
 */
export function planShift(date: string, events: ScheduleEvent[], tasks: ResolvedTask[], o: {
  from: number; until: number | null; delta: number; useBuffers: boolean; includeTasks: boolean;
}): ShiftRow[] {
  const inRange = (m: number) => m >= o.from && (o.until === null || m < o.until);
  const day = events.filter((e) => e.date === date && inRange(e.startMin)).sort((a, b) => a.startMin - b.startMin);
  const rows: ShiftRow[] = [];
  const offsets: { at: number; delta: number }[] = [];
  let delta = o.delta;

  for (const e of day) {
    offsets.push({ at: e.startMin, delta });
    if (delta === 0) continue;
    const start = e.startMin + delta;
    let end = e.endMin + delta;
    if (o.useBuffers && delta > 0 && e.category === 'Rest & buffer') {
      const length = e.endMin - e.startMin;
      if (delta >= length) {
        // Fully used up: keep a short marker so the block isn't lost.
        const keep = Math.min(5, length);
        end = start + keep;
        delta = Math.max(0, end - e.endMin);
      } else {
        end = e.endMin;
        delta = 0;
      }
    }
    rows.push({
      kind: 'event', id: e.id, revision: e.revision, title: e.title,
      from: { start: e.startMin, end: e.endMin }, to: { start, end },
      warning: shiftWarning(e, start, end), invalid: start < 0 || start >= DAY || end > MAX_MINUTE,
    });
  }

  if (o.includeTasks) {
    for (const r of tasks) {
      if (r.date !== date || followsEvent(r) || r.task.done || r.startMin === null || !inRange(r.startMin)) continue;
      const at = r.startMin;
      const shift = [...offsets].reverse().find((x) => x.at <= at)?.delta ?? o.delta;
      if (shift === 0) continue;
      const start = at + shift;
      const end = r.endMin === null ? null : r.endMin + shift;
      rows.push({
        kind: 'task', id: r.task.id, revision: r.task.revision, title: r.task.title,
        from: { start: at, end: r.endMin }, to: { start, end }, warning: null,
        invalid: start < 0 || start >= DAY || (end ?? 0) > MAX_MINUTE,
      });
    }
  }
  return rows.sort((a, b) => a.from.start - b.from.start);
}

export function toMoveSet(rows: ShiftRow[]): MoveSet {
  return {
    events: rows.flatMap((r) => (r.kind === 'event' && r.to.end !== null ? [{ id: r.id, revision: r.revision, startMin: r.to.start, endMin: r.to.end }] : [])),
    tasks: rows.flatMap((r) => (r.kind === 'task' ? [{ id: r.id, revision: r.revision, startMin: r.to.start, endMin: r.to.end }] : [])),
  };
}

/* ---------- Grouping ---------- */

/** "Ceremony: Swagatam" → { group: 'Ceremony', step: 'Swagatam' } */
export function splitTitle(title: string): { group: string; step: string } | null {
  const m = /^([^:]{2,30}):\s+(.+)$/.exec(title);
  return m ? { group: m[1].trim(), step: m[2].trim() } : null;
}

const HEADLINE = ['Ritual', 'Party', 'Food & drink'];

function highlightName(title: string): string {
  const group = splitTitle(title)?.group;
  if (group) return group;
  const name = shortTitle(title).split(' — ')[0].replace(/\s+#\d+$/, '').replace(/\s+\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}$/, '').trim();
  const [first, ...rest] = name.split(' / ');
  // "Venue / vendor checks" is one phrase; "Lunch / rinse / rest" is a list.
  return rest.length && (rest.length > 1 || first.includes(' ')) ? first : name;
}

/** A few names that identify a day at a glance. */
export function dayHighlights(events: ScheduleEvent[], max = 3): string[] {
  const sorted = [...events].sort((a, b) => a.startMin - b.startMin);
  const main = sorted.filter((e) => HEADLINE.includes(e.category));
  const length = (e: ScheduleEvent) => e.endMin - e.startMin;
  // Multi-step events such as Sangeet or Reception say the most about a day.
  const weight = new Map<string, number>();
  for (const e of main) {
    const name = highlightName(e.title);
    weight.set(name, (weight.get(name) ?? 0) + length(e) + (splitTitle(e.title) ? DAY : 0));
  }
  const ranked = main.length
    ? [...weight.keys()].sort((a, b) => (weight.get(b) ?? 0) - (weight.get(a) ?? 0))
    : [...new Set([...sorted].sort((a, b) => length(b) - length(a)).map((e) => highlightName(e.title)))];
  const top = ranked.slice(0, max);
  const names = [...new Set(sorted.map((e) => highlightName(e.title)))].filter((n) => top.includes(n));
  return names.filter((n) => !names.some((other) => n.startsWith(`${other} `) && !other.includes(' ')));
}

/* ---------- Contact ---------- */

export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** WhatsApp needs the country code. Ten digits without a "+" are read as US/Canada. */
export function whatsappUrl(phone: string, text?: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && !phone.trim().startsWith('+')) digits = `1${digits}`;
  digits = digits.replace(/^00/, '');
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export interface Run { id: string; name: string; events: ScheduleEvent[]; startMin: number; endMin: number }

/** Back-to-back events that share a prefix, such as "Ceremony: …". */
export function findRuns(events: ScheduleEvent[], min = 3): Map<string, Run> {
  const byEvent = new Map<string, Run>();
  let current: Run | null = null;
  const flush = () => { if (current && current.events.length >= min) for (const e of current.events) byEvent.set(e.id, current); };
  for (const e of [...events].sort((a, b) => a.startMin - b.startMin)) {
    const name = splitTitle(e.title)?.group;
    if (current && name === current.name && e.startMin - current.endMin <= 15) {
      current.events.push(e);
      current.endMin = Math.max(current.endMin, e.endMin);
      continue;
    }
    flush();
    current = name ? { id: e.id, name, events: [e], startMin: e.startMin, endMin: e.endMin } : null;
  }
  flush();
  return byEvent;
}

/* ---------- Follow-ups and nudges ---------- */

export const isWaiting = (t: ScheduleTask) => !t.done && Boolean(t.waitingOn);
export const needsFollowUp = (t: ScheduleTask, now: Clock) => isWaiting(t) && t.followUpDate !== null && t.followUpDate <= now.date;

export const NUDGE_DAYS = 7;

/** People with open tasks that are overdue or due in the next week. */
export function nudgeList(people: Person[], tasks: ResolvedTask[], now: Clock) {
  const due = tasks.filter((r) => !r.task.done && !isWaiting(r.task) && r.date !== null && daysUntil(r.date, now) <= NUDGE_DAYS);
  return people
    .map((person) => ({ person, tasks: due.filter((r) => r.task.assigneeIds.includes(person.id)) }))
    .filter((n) => n.tasks.length > 0);
}

/* ---------- Packing ---------- */

/** Custom lists first, then the puja lists. */
export function packingLists(items: { list: string }[]): string[] {
  const custom = [...new Set(items.map((i) => i.list))].filter((l) => !PUJA_LISTS.some((p) => p === l));
  return [...custom, ...PUJA_LISTS];
}

export const NO_BAG = 'No bag yet';
export function groupByBag(items: PujaItem[]): { bag: string; items: PujaItem[] }[] {
  const bagOf = (item: PujaItem) => item.bag ?? '';
  const bags = [...new Set(items.map(bagOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return [...bags, ''].map((bag) => ({ bag: bag || NO_BAG, items: items.filter((i) => bagOf(i) === bag) })).filter((g) => g.items.length > 0);
}
