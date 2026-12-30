import { NATURE_LABEL, natureOf, timingDays, timingText, timingsFor } from './auspicious';
import { compareWhen, groupByDay, indexById, itemsFor, resolveAll } from './model';
import { formatDay, formatRange, formatTime } from './time';
import { findRuns } from './planning';
import { PUJA_LISTS, type Person, type ScheduleData } from './types';

function cell(value: string): string {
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
      cells: ['Task', r.date ?? '', time(r.startMin), time(r.endMin), r.task.title, names(r.task.assigneeIds), '', r.event?.title ?? '', r.location, r.task.notes, r.task.done ? 'Done' : 'Open'],
    })),
    ...timingDays().flatMap((date) => timingsFor(date).map((t) => ({
      date, startMin: t.startMin,
      cells: ['Choghadiya', date, time(t.startMin), t.kind === 'window' ? time(t.endMin) : '', t.name, '', NATURE_LABEL[natureOf(t.name)], '', '', t.kind === 'change' ? `${t.from} ends` : '', ''],
    }))),
  ].sort(compareWhen);
  const header = ['Type', 'Date', 'Start', 'End', 'Title', 'People', 'Category', 'Event', 'Location', 'Notes', 'Status'];
  return [header, ...rows.map((r) => r.cells)].map((row) => row.map(cell).join(',')).join('\r\n');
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
  if (bringing.length > 0) lines.push('', '*Puja items to bring*', ...bringing.map((i) => `• ${i.item}`));
  if (items.length === 0 && bringing.length === 0) lines.push('', 'Nothing assigned yet.');
  if (link) lines.push('', `See updates and check things off: ${link}`);
  return lines.join('\n');
}

export function pujaText(data: ScheduleData): string {
  const people = indexById(data.people);
  return PUJA_LISTS.flatMap((list) => {
    const items = data.pujaItems.filter((i) => i.list === list);
    if (items.length === 0) return [];
    return [[`*${list}*`, ...items.map((i) => `• ${i.item}${i.ownerId && people.has(i.ownerId) ? ` (${people.get(i.ownerId)?.name})` : ''}`)].join('\n')];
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
