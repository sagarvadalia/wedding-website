import { NATURE_LABEL, natureOf, timingDays, timingText, timingsFor } from './auspicious';
import { compareWhen, groupByDay, indexById, itemsFor, resolveAll, type ResolvedTask } from './model';
import { formatDay, formatRange, formatTime } from './time';
import { findRuns, isWaiting, packingLists } from './planning';
import { type Person, type ScheduleData } from './types';

export function csvCell(value: string): string {
  // Stop spreadsheets from running user text as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(data: ScheduleData): string {
  const people = indexById(data.people);
  const names = (ids: string[]) => ids.map((id) => people.get(id)?.name ?? '').filter(Boolean).join('; ');
  const time = (m: number | null) => (m === null ? '' : formatTime(m));
  const rows = [
    ...data.events.map((e) => ({
      date: e.date, startMin: e.startMin,
      cells: ['Event', e.date, time(e.startMin), time(e.endMin), e.title, names(e.assigneeIds), e.category, '', e.location, e.notes, e.tentative ? 'To confirm' : ''],
    })),
    ...resolveAll(data).map((r) => ({
      date: r.date, startMin: r.startMin,
      cells: ['Task', r.date ?? '', time(r.startMin), time(r.endMin), r.task.title, names(r.task.assigneeIds), '', r.event?.title ?? '', r.location, r.task.notes, r.task.done ? 'Done' : isWaiting(r.task) ? `Waiting on ${r.task.waitingOn}${r.task.followUpDate ? ` (follow up ${r.task.followUpDate})` : ''}` : 'Open'],
    })),
    ...timingDays().flatMap((date) => timingsFor(date).map((t) => ({
      date, startMin: t.startMin,
      cells: ['Choghadiya', date, time(t.startMin), t.kind === 'window' ? time(t.endMin) : '', t.name, '', NATURE_LABEL[natureOf(t.name)], '', '', t.kind === 'change' ? `${t.from} ends` : '', ''],
    }))),
  ].sort(compareWhen);
  const header = ['Type', 'Date', 'Start', 'End', 'Title', 'People', 'Category', 'Event', 'Location', 'Notes', 'Status'];
  return [header, ...rows.map((r) => r.cells)].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

/** Plain-text itinerary that pastes cleanly into a chat. */
export function itineraryText(person: Person, data: ScheduleData, link?: string): string {
  const items = itemsFor(person.id, data.events, resolveAll(data)).filter((i) => i.kind === 'event' || !i.resolved.task.done);
  const lines = [`*${person.name}'s wedding schedule*`];
  for (const group of groupByDay(items)) {
    lines.push('', `*${group.date ? formatDay(group.date, 'long') : 'Anytime'}*`);
    const timings = timingsFor(group.date);
    if (timings.length > 0) lines.push(`_Timings: ${timings.map(timingText).join('; ')}_`);
    for (const item of group.items) {
      const when = item.startMin === null ? '' : `${formatRange(item.startMin, item.endMin)}: `;
      const title = item.kind === 'event' ? `${item.event.title}${item.event.tentative ? ' (to confirm)' : ''}` : item.resolved.task.title;
      const place = item.kind === 'event' ? item.event.location : item.resolved.location;
      lines.push(`• ${when}${title}${place ? ` (${place})` : ''}`);
      if (item.kind === 'task' && item.resolved.task.notes) lines.push(`   ${item.resolved.task.notes}`);
    }
  }
  const bringing = data.pujaItems.filter((i) => i.ownerId === person.id && !i.packed);
  if (bringing.length > 0) lines.push('', '*Things to bring*', ...bringing.map((i) => `• ${i.item}`));
  if (items.length === 0 && bringing.length === 0) lines.push('', 'Nothing assigned yet.');
  if (link) lines.push('', `See updates and check things off: ${link}`);
  return lines.join('\n');
}

export function pujaText(data: ScheduleData): string {
  const people = indexById(data.people);
  return packingLists(data.pujaItems).flatMap((list) => {
    const items = data.pujaItems.filter((i) => i.list === list);
    if (items.length === 0) return [];
    return [[`*${list}*`, ...items.map((i) => { const extra = [i.ownerId ? people.get(i.ownerId)?.name : '', i.bag].filter(Boolean).join(', '); return `• ${i.item}${extra ? ` (${extra})` : ''}`; })].join('\n')];
  }).join('\n\n');
}

/** One day as a message for the family group chat. Leaves out buffers and admin notes. */
export function dayText(date: string, data: ScheduleData): string {
  const events = data.events.filter((e) => e.date === date && e.category !== 'Rest & buffer').sort(compareWhen);
  const runs = findRuns(events);
  const lines = [`*${formatDay(date, 'long')}*`];
  for (const e of events) {
    const run = runs.get(e.id);
    if (run && run.id !== e.id) continue;
    const place = e.location ? ` (${e.location})` : '';
    lines.push(run ? `• ${formatRange(run.startMin, run.endMin)}: ${run.name}${place}` : `• ${formatRange(e.startMin, e.endMin)}: ${e.title}${e.tentative ? ' (to confirm)' : ''}${place}`);
  }
  return lines.join('\n');
}

const NUDGE_LIMIT = 10;

/** A short reminder for one person. */
export function nudgeText(person: Person, tasks: ResolvedTask[], link?: string): string {
  const lines = tasks.slice(0, NUDGE_LIMIT).map((r) => `• ${r.task.title}${r.date ? ` (${formatDay(r.date)}${r.startMin !== null ? `, ${formatRange(r.startMin, r.endMin)}` : ''})` : ''}`);
  if (tasks.length > NUDGE_LIMIT) lines.push(`• and ${tasks.length - NUDGE_LIMIT} more`);
  return [`Hi ${person.name}! A quick reminder about what's coming up for the wedding:`, '', ...lines, ...(link ? ['', `You can check things off here: ${link}`] : []), '', 'Thank you!'].join('\n');
}
