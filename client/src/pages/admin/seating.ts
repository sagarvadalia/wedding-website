import { csvCell } from '../../features/schedule/export';
import type { Guest } from '../../lib/api';

export const guestName = (g: Guest) => `${g.firstName} ${g.lastName}`.trim();
export const tableOf = (g: Guest) => g.table ?? '';
export const seatsFor = (guests: Guest[]) => guests.reduce((n, g) => n + 1 + (g.plusOne?.name ? 1 : 0), 0);
export const tableLabel = (t: string) => (/^\d+$/.test(t) ? `Table ${t}` : t);

/** Guests who need a seat. Anyone already seated stays visible so they can be moved off. */
export function seatable(guests: Guest[], includeUnconfirmed: boolean): Guest[] {
  return guests.filter((g) => tableOf(g) !== '' || g.rsvpStatus === 'confirmed'
    || (includeUnconfirmed && (g.rsvpStatus === 'pending' || g.rsvpStatus === 'maybe')));
}

/** Tables in natural order (2 before 10), with unseated guests last. */
export function byTable(guests: Guest[]): { table: string; guests: Guest[] }[] {
  const groups = new Map<string, Guest[]>();
  for (const g of guests) groups.set(tableOf(g), [...(groups.get(tableOf(g)) ?? []), g]);
  return [...groups.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })))
    .map(([table, list]) => ({ table, guests: [...list].sort((x, y) => x.lastName.localeCompare(y.lastName) || x.firstName.localeCompare(y.firstName)) }));
}

export function byParty(guests: Guest[]): { id: string; name: string; guests: Guest[] }[] {
  const groups = new Map<string, Guest[]>();
  for (const g of guests) groups.set(g.groupId, [...(groups.get(g.groupId) ?? []), g]);
  return [...groups.entries()]
    .map(([id, list]) => ({ id, guests: list, name: list[0].groupName || list.map(guestName).join(', ') }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** One row per seat, so plus-ones get their own place card. */
export function seatingCsv(guests: Guest[]): string {
  const rows = [['Table', 'Name', 'Dietary restrictions', 'Party', 'RSVP']];
  for (const { table, guests: list } of byTable(guests)) {
    for (const g of list) {
      rows.push([table, guestName(g), g.dietaryRestrictions ?? '', g.groupName ?? '', g.rsvpStatus]);
      if (g.plusOne?.name) rows.push([table, g.plusOne.name, g.plusOne.dietaryRestrictions ?? '', g.groupName ?? '', g.rsvpStatus]);
    }
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
