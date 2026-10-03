import type { Guest } from '@/lib/api';

export type GuestRsvpFilter = 'all' | Guest['rsvpStatus'];
export type GuestBookedFilter = 'all' | 'booked' | 'not_booked';
export type GuestPlusOneFilter = 'all' | 'allowed' | 'not_allowed';

export type GuestSortColumn =
  | 'name'
  | 'email'
  | 'group'
  | 'status'
  | 'booked'
  | 'rsvpReminder'
  | 'travelReminder';

export type GuestSortDirection = 'asc' | 'desc';

export interface GuestTableFilters {
  search: string;
  rsvpStatus: GuestRsvpFilter;
  groupId: string;
  booked: GuestBookedFilter;
  plusOne: GuestPlusOneFilter;
}

export interface GuestTableSort {
  column: GuestSortColumn;
  direction: GuestSortDirection;
}

export const DEFAULT_GUEST_TABLE_FILTERS: GuestTableFilters = {
  search: '',
  rsvpStatus: 'all',
  groupId: '',
  booked: 'all',
  plusOne: 'all',
};

export const DEFAULT_GUEST_TABLE_SORT: GuestTableSort = {
  column: 'group',
  direction: 'asc',
};

const compareStrings = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: 'base' });

function guestSearchHaystack(guest: Guest): string {
  const parts = [
    guest.firstName,
    guest.lastName,
    guest.email ?? '',
    guest.groupName ?? '',
    guest.dietaryRestrictions ?? '',
    guest.songRequest ?? '',
    guest.plusOne?.name ?? '',
  ];
  return parts.join(' ').toLowerCase();
}

export function guestMatchesFilters(guest: Guest, filters: GuestTableFilters): boolean {
  const search = filters.search.trim().toLowerCase();
  if (search && !guestSearchHaystack(guest).includes(search)) {
    return false;
  }
  if (filters.rsvpStatus !== 'all' && guest.rsvpStatus !== filters.rsvpStatus) {
    return false;
  }
  if (filters.groupId && guest.groupId !== filters.groupId) {
    return false;
  }
  if (filters.booked === 'booked' && !guest.hasBooked) {
    return false;
  }
  if (filters.booked === 'not_booked' && guest.hasBooked) {
    return false;
  }
  if (filters.plusOne === 'allowed' && !guest.allowedPlusOne) {
    return false;
  }
  if (filters.plusOne === 'not_allowed' && guest.allowedPlusOne) {
    return false;
  }
  return true;
}

function reminderSortValue(date: string | null | undefined): number {
  if (!date) return Number.NEGATIVE_INFINITY;
  const t = new Date(date).getTime();
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
}

const RSVP_ORDER: Record<Guest['rsvpStatus'], number> = {
  pending: 0,
  confirmed: 1,
  maybe: 2,
  declined: 3,
};

function compareGuests(
  a: Guest,
  b: Guest,
  sort: GuestTableSort,
): number {
  let cmp = 0;
  switch (sort.column) {
    case 'name': {
      const first = compareStrings(a.firstName, b.firstName);
      cmp = first !== 0 ? first : compareStrings(a.lastName, b.lastName);
      break;
    }
    case 'email':
      cmp = compareStrings(a.email ?? '', b.email ?? '');
      break;
    case 'group':
      cmp = compareStrings(a.groupName ?? '', b.groupName ?? '');
      if (cmp === 0) {
        const first = compareStrings(a.firstName, b.firstName);
        cmp = first !== 0 ? first : compareStrings(a.lastName, b.lastName);
      }
      break;
    case 'status':
      cmp = RSVP_ORDER[a.rsvpStatus] - RSVP_ORDER[b.rsvpStatus];
      break;
    case 'booked':
      cmp = Number(a.hasBooked) - Number(b.hasBooked);
      break;
    case 'rsvpReminder':
      cmp = reminderSortValue(a.lastRsvpReminderAt) - reminderSortValue(b.lastRsvpReminderAt);
      break;
    case 'travelReminder':
      cmp = reminderSortValue(a.lastTravelReminderAt) - reminderSortValue(b.lastTravelReminderAt);
      break;
    default: {
      const _exhaustive: never = sort.column;
      return _exhaustive;
    }
  }
  if (cmp === 0) {
    const idCmp = compareStrings(a._id, b._id);
    return idCmp;
  }
  return sort.direction === 'asc' ? cmp : -cmp;
}

export function filterAndSortGuests(
  guests: Guest[],
  filters: GuestTableFilters,
  sort: GuestTableSort,
): Guest[] {
  const filtered = guests.filter((g) => guestMatchesFilters(g, filters));
  return [...filtered].sort((a, b) => compareGuests(a, b, sort));
}

export function hasActiveGuestFilters(filters: GuestTableFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.rsvpStatus !== 'all' ||
    filters.groupId !== '' ||
    filters.booked !== 'all' ||
    filters.plusOne !== 'all'
  );
}

export function isDefaultGuestSort(sort: GuestTableSort): boolean {
  return sort.column === DEFAULT_GUEST_TABLE_SORT.column && sort.direction === DEFAULT_GUEST_TABLE_SORT.direction;
}

export function toggleGuestSort(
  current: GuestTableSort,
  column: GuestSortColumn,
): GuestTableSort {
  if (current.column === column) {
    return { column, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  }
  return { column, direction: 'asc' };
}
