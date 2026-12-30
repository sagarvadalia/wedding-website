import { PERIODS, WEDDING_DAYS, absoluteMinute, periodOf, type PeriodKey } from './time';
import type { EventFields, Person, ScheduleData, ScheduleEvent, ScheduleTask, TaskFields } from './types';

export interface ResolvedTask {
  task: ScheduleTask;
  event: ScheduleEvent | null;
  date: string | null;
  startMin: number | null;
  endMin: number | null;
  inheritsTime: boolean;
  location: string;
}

export interface Conflict {
  personId: string;
  otherId: string;
  otherTitle: string;
}

export function resolveTask(task: ScheduleTask, events: Map<string, ScheduleEvent>): ResolvedTask {
  const event = task.eventId ? events.get(task.eventId) ?? null : null;
  if (!event || task.dueDate) {
    return { task, event, date: (event ? task.dueDate : task.date ?? task.dueDate) ?? null, startMin: task.startMin, endMin: task.endMin, inheritsTime: false, location: task.location };
  }
  const inheritsTime = task.startMin === null;
  return {
    task, event, inheritsTime,
    date: event.date,
    startMin: inheritsTime ? event.startMin : task.startMin,
    endMin: inheritsTime ? event.endMin : task.endMin,
    location: task.location || event.location,
  };
}

/** Attached to an event and timed by it. */
export const followsEvent = (r: ResolvedTask) => r.event !== null && !r.task.dueDate;

interface When { date: string | null; startMin: number | null }

/** Dated before undated; within a day, untimed first. */
export function compareWhen(a: When, b: When): number {
  if (a.date !== b.date) {
    if (a.date === null) return 1;
    if (b.date === null) return -1;
    return a.date < b.date ? -1 : 1;
  }
  return (a.startMin ?? -1) - (b.startMin ?? -1);
}

export function indexById<T extends { id: string }>(list: T[]): Map<string, T> {
  return new Map(list.map((item) => [item.id, item]));
}

export function resolveAll(data: Pick<ScheduleData, 'events' | 'tasks'>): ResolvedTask[] {
  const events = indexById(data.events);
  return data.tasks.map((t) => resolveTask(t, events)).sort(compareWhen);
}

export function allDays(data: Pick<ScheduleData, 'events' | 'tasks'>): string[] {
  const days = new Set(WEDDING_DAYS);
  for (const e of data.events) days.add(e.date);
  for (const t of data.tasks) {
    if (t.date) days.add(t.date);
    if (t.dueDate) days.add(t.dueDate);
  }
  return [...days].sort();
}

/* ---------- Conflicts ---------- */

interface Booking { id: string; family: string; title: string; start: number; end: number }

/**
 * Overlaps between one person's open commitments. A task never conflicts with
 * its own event or sibling tasks, and tasks without an end time are treated as
 * reminders that don't block time.
 */
export function findConflicts(events: ScheduleEvent[], tasks: ResolvedTask[]): Map<string, Conflict[]> {
  const byPerson = new Map<string, Booking[]>();
  const add = (people: string[], b: Booking) => {
    for (const p of people) byPerson.set(p, [...(byPerson.get(p) ?? []), b]);
  };
  for (const e of events) {
    add(e.assigneeIds, { id: e.id, family: e.id, title: e.title, start: absoluteMinute(e.date, e.startMin), end: absoluteMinute(e.date, e.endMin) });
  }
  for (const r of tasks) {
    if (r.task.done || r.date === null || r.startMin === null || r.endMin === null) continue;
    add(r.task.assigneeIds, {
      id: r.task.id, family: followsEvent(r) && r.event ? r.event.id : r.task.id, title: r.task.title,
      start: absoluteMinute(r.date, r.startMin), end: absoluteMinute(r.date, r.endMin),
    });
  }

  const result = new Map<string, Conflict[]>();
  const flag = (a: Booking, b: Booking, personId: string) =>
    result.set(a.id, [...(result.get(a.id) ?? []), { personId, otherId: b.id, otherTitle: b.title }]);
  for (const [personId, bookings] of byPerson) {
    bookings.sort((a, b) => a.start - b.start);
    bookings.forEach((a, i) => {
      for (const b of bookings.slice(i + 1)) {
        if (b.start >= a.end) break;
        if (a.family === b.family) continue;
        flag(a, b, personId);
        flag(b, a, personId);
      }
    });
  }
  return result;
}

/* ---------- Filtering ---------- */

export interface Filters {
  personIds: string[];
  query: string;
  hideDone: boolean;
  show: 'all' | 'events' | 'tasks';
}
export const NO_FILTERS: Filters = { personIds: [], query: '', hideDone: false, show: 'all' };

export const hasFilters = (f: Filters) => f.personIds.length > 0 || f.query.trim() !== '' || f.hideDone || f.show !== 'all';

function matchesQuery(query: string, fields: string[], people: string[], names: Map<string, Person>): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [...fields, ...people.map((p) => names.get(p)?.name ?? '')].join(' ').toLowerCase();
  return words.every((w) => haystack.includes(w));
}

const matchesPeople = (f: Filters, ids: string[]) => f.personIds.length === 0 || ids.some((id) => f.personIds.includes(id));

export function taskMatches(r: ResolvedTask, f: Filters, names: Map<string, Person>): boolean {
  if (f.show === 'events' || (f.hideDone && r.task.done)) return false;
  return matchesPeople(f, r.task.assigneeIds)
    && matchesQuery(f.query, [r.task.title, r.task.notes, r.task.waitingOn, r.location, r.event?.title ?? ''], r.task.assigneeIds, names);
}

export function eventMatches(e: ScheduleEvent, f: Filters, names: Map<string, Person>): boolean {
  if (f.show === 'tasks') return false;
  return matchesPeople(f, e.assigneeIds)
    && matchesQuery(f.query, [e.title, e.notes, e.location, e.category], e.assigneeIds, names);
}

/* ---------- Day agenda ---------- */

export interface AgendaEvent {
  event: ScheduleEvent;
  tasks: ResolvedTask[];
  /** Shown only because one of its tasks matches the filters. */
  contextOnly: boolean;
}
export interface AgendaSlot {
  startMin: number;
  events: AgendaEvent[];
  tasks: ResolvedTask[];
}
export interface AgendaPeriod { key: PeriodKey; label: string; slots: AgendaSlot[] }
export interface Agenda { anytime: ResolvedTask[]; periods: AgendaPeriod[] }

/** Linked tasks sit inside their event unless they happen outside its hours. */
export function isNested(r: ResolvedTask): boolean {
  if (!r.event || !followsEvent(r) || r.startMin === null) return false;
  return r.inheritsTime || (r.startMin >= r.event.startMin && r.startMin < r.event.endMin);
}

export function buildAgenda(date: string, events: ScheduleEvent[], tasks: ResolvedTask[], f: Filters, names: Map<string, Person>, alignWithEvents = false, boundaries: number[] = []): Agenda {
  const dayTasks = tasks.filter((r) => r.date === date && taskMatches(r, f, names));
  const nested = new Map<string, ResolvedTask[]>();
  const loose: ResolvedTask[] = [];
  for (const r of dayTasks) {
    if (r.event && isNested(r) && f.show !== 'tasks') nested.set(r.event.id, [...(nested.get(r.event.id) ?? []), r]);
    else loose.push(r);
  }

  const slots = new Map<number, AgendaSlot>();
  const slot = (startMin: number) => {
    const existing = slots.get(startMin);
    if (existing) return existing;
    const created: AgendaSlot = { startMin, events: [], tasks: [] };
    slots.set(startMin, created);
    return created;
  };

  for (const event of events) {
    if (event.date !== date) continue;
    const inner = nested.get(event.id) ?? [];
    const visible = eventMatches(event, f, names);
    if (visible || inner.length > 0) slot(event.startMin).events.push({ event, tasks: inner, contextOnly: !visible });
  }
  const anytime: ResolvedTask[] = [];
  const eventSlots = [...slots.values()].sort((a, b) => a.startMin - b.startMin);
  for (const r of loose) {
    const start = r.startMin;
    if (start === null) { anytime.push(r); continue; }
    // Sit beside the event that is under way, so parallel work lines up,
    // unless an auspicious-timing boundary falls between the two.
    const host = alignWithEvents
      ? [...eventSlots].reverse().find((s) => s.startMin <= start && s.events.some((e) => start < e.event.endMin)
        && !boundaries.some((b) => b > s.startMin && b <= start))
      : undefined;
    (host ?? slot(start)).tasks.push(r);
  }

  const ordered = [...slots.values()].sort((a, b) => a.startMin - b.startMin);
  const periods = PERIODS
    .map((p) => ({ key: p.key, label: p.label, slots: ordered.filter((s) => periodOf(s.startMin) === p.key) }))
    .filter((p) => p.slots.length > 0);
  return { anytime, periods };
}

/* ---------- Items per person ---------- */

export type Item =
  | { kind: 'event'; id: string; date: string; startMin: number; endMin: number; event: ScheduleEvent }
  | { kind: 'task'; id: string; date: string | null; startMin: number | null; endMin: number | null; resolved: ResolvedTask };

export function itemsFor(personId: string | null, events: ScheduleEvent[], tasks: ResolvedTask[]): Item[] {
  const mine = (ids: string[]) => (personId === null ? ids.length === 0 : ids.includes(personId));
  const items: Item[] = [];
  if (personId !== null) {
    for (const event of events) {
      if (mine(event.assigneeIds)) items.push({ kind: 'event', id: event.id, date: event.date, startMin: event.startMin, endMin: event.endMin, event });
    }
  }
  for (const resolved of tasks) {
    if (mine(resolved.task.assigneeIds)) {
      items.push({ kind: 'task', id: resolved.task.id, date: resolved.date, startMin: resolved.startMin, endMin: resolved.endMin, resolved });
    }
  }
  return items.sort(compareWhen);
}

export function groupByDay<T extends When>(items: T[]): { date: string | null; items: T[] }[] {
  const groups: { date: string | null; items: T[] }[] = [];
  for (const item of [...items].sort(compareWhen)) {
    const last = groups[groups.length - 1];
    if (last && last.date === item.date) last.items.push(item);
    else groups.push({ date: item.date, items: [item] });
  }
  return groups;
}

export interface GridRow {
  /** Hour start, or null for untimed items. */
  hour: number | null;
  shared: ScheduleEvent[];
  cells: Map<string, Item[]>;
}

/** Hour rows by person columns. Unassigned events form one shared column. */
export function buildGrid(date: string, personIds: string[], events: ScheduleEvent[], tasks: ResolvedTask[], extraMinutes: number[] = []) {
  const rows = new Map<number | null, GridRow>();
  const row = (min: number | null) => {
    const hour = min === null ? null : Math.floor(min / 60) * 60;
    const existing = rows.get(hour);
    if (existing) return existing;
    const created: GridRow = { hour, shared: [], cells: new Map() };
    rows.set(hour, created);
    return created;
  };
  const dayEvents = events.filter((e) => e.date === date);
  const dayTasks = tasks.filter((r) => r.date === date);
  for (const e of dayEvents) if (e.assigneeIds.length === 0) row(e.startMin).shared.push(e);
  const columns = personIds.filter((id) => {
    const items = itemsFor(id, dayEvents, dayTasks);
    for (const item of items) {
      const r = row(item.startMin);
      r.cells.set(id, [...(r.cells.get(id) ?? []), item]);
    }
    return items.length > 0;
  });
  for (const min of extraMinutes) row(min);
  return { columns, rows: [...rows.values()].sort((a, b) => (a.hour ?? -1) - (b.hour ?? -1)) };
}

/* ---------- Drafts ---------- */

export function emptyTask(overrides: Partial<TaskFields> = {}): TaskFields {
  return { title: '', assigneeIds: [], eventId: null, date: null, startMin: null, endMin: null, dueDate: null, waitingOn: '', followUpDate: null, location: '', notes: '', ...overrides };
}

export function emptyEvent(date: string, overrides: Partial<EventFields> = {}): EventFields {
  return { date, startMin: 600, endMin: 660, title: '', category: 'Logistics', location: '', notes: '', assigneeIds: [], tentative: false, ...overrides };
}

export function taskFields(t: TaskFields): TaskFields {
  return { title: t.title, assigneeIds: t.assigneeIds, eventId: t.eventId, date: t.date, startMin: t.startMin, endMin: t.endMin, dueDate: t.dueDate ?? null, waitingOn: t.waitingOn ?? '', followUpDate: t.followUpDate ?? null, location: t.location, notes: t.notes };
}

export function eventFields(e: EventFields): EventFields {
  return { date: e.date, startMin: e.startMin, endMin: e.endMin, title: e.title, category: e.category, location: e.location, notes: e.notes, assigneeIds: e.assigneeIds, tentative: e.tentative };
}

export function progress(tasks: { done: boolean }[]) {
  return { done: tasks.filter((t) => t.done).length, total: tasks.length };
}
