/**
 * Optional RSVP-by date from RSVP_BY_DATE (ISO date, e.g. 2027-03-01).
 * Guests can still submit and edit an RSVP after this date.
 */
export function getRsvpByDate(): Date | null {
  const raw = process.env.RSVP_BY_DATE;
  if (!raw?.trim()) return null;
  const date = new Date(raw.trim());
  return Number.isNaN(date.getTime()) ? null : date;
}
