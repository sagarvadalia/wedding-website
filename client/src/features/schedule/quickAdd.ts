import { DAY, WEDDING_DAYS, resolveEnd } from './time';
import type { Person } from './types';

export interface ParsedTask {
  title: string;
  assigneeIds: string[];
  date: string | null;
  startMin: number | null;
  endMin: number | null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const TIME = String.raw`(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?`;
const RANGE_RE = new RegExp(String.raw`(?:\b(?:at|from|@)\s*|@\s*)?(?<![\w:/])${TIME}\s*(?:-|–|to)\s*${TIME}(?![\w/])`, 'i');
const SINGLE_RE = new RegExp(String.raw`(?:(\bat\s+|@\s*)|(?<![\w:/]))${TIME}(?![\w/])`, 'gi');
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const WEEKDAY = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)';
const WEEKDAY_RE = new RegExp(String.raw`\b(?:on|by)\s+${WEEKDAY}\b|\b${WEEKDAY}(?=\s*(?:$|at\b|\d))`, 'i');
const DATE_RE = /(?:\b(?:on|by)\s+)?\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toMinutes(h: string, m: string | undefined, meridiem: string | undefined): number | null {
  const hour = Number(h);
  const min = Number(m ?? 0);
  if (min > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    return ((hour % 12) + (meridiem.toLowerCase().startsWith('p') ? 12 : 0)) * 60 + min;
  }
  return hour > 23 ? null : hour * 60 + min;
}

/** Without am/pm, read 1–6 as afternoon. */
const guess = (h: string) => (Number(h) >= 1 && Number(h) <= 6 ? 'pm' : undefined);

function cut(text: string, index: number, length: number) {
  return `${text.slice(0, index)} ${text.slice(index + length)}`;
}

/** Pick the year that puts the date closest to the reference day. */
function nearestDate(month: number, day: number, reference: string): string | null {
  const ref = Date.parse(`${reference}T00:00:00Z`);
  const year = Number(reference.slice(0, 4));
  const candidates = [year - 1, year, year + 1]
    .map((y) => new Date(Date.UTC(y, month, day)))
    .filter((d) => d.getUTCMonth() === month)
    .sort((a, b) => Math.abs(a.getTime() - ref) - Math.abs(b.getTime() - ref));
  return candidates[0]?.toISOString().slice(0, 10) ?? null;
}

function aliases(people: Person[]): { alias: string; id: string }[] {
  const firsts = new Map<string, number>();
  for (const p of people) {
    const first = p.name.split(' ')[0].toLowerCase();
    firsts.set(first, (firsts.get(first) ?? 0) + 1);
  }
  const list = people.flatMap((p) => {
    const first = p.name.split(' ')[0];
    const full = { alias: p.name, id: p.id };
    return first !== p.name && firsts.get(first.toLowerCase()) === 1 ? [full, { alias: first, id: p.id }] : [full];
  });
  return list.sort((a, b) => b.alias.length - a.alias.length);
}

/**
 * Reads "Grace create welcome gift bags at 8 pm on April 1".
 * People are recognised at the start ("Grace and Binal: ...") or as @mentions.
 */
export function parseQuickAdd(input: string, people: Person[], referenceDate: string): ParsedTask {
  let text = input.trim();
  const assigneeIds: string[] = [];
  const known = aliases(people);
  const take = (id: string) => { if (!assigneeIds.includes(id)) assigneeIds.push(id); };

  for (const { alias, id } of known) {
    const re = new RegExp(String.raw`(^|\s)@${escape(alias)}(?![\w])`, 'i');
    if (re.test(text)) { take(id); text = text.replace(re, ' '); }
  }

  for (;;) {
    const hit = known.find(({ alias }) => new RegExp(String.raw`^${escape(alias)}(?=$|[\s:,&])`, 'i').test(text));
    if (!hit) break;
    take(hit.id);
    text = text.slice(hit.alias.length).replace(/^\s*(?:,|&|\+|and\b)?\s*(?:[:\-–—]\s*)?(?:(?:will|should)\s+)?/i, '');
  }

  let date: string | null = null;
  const d = DATE_RE.exec(text);
  if (d) {
    date = nearestDate(MONTHS.indexOf(d[1].slice(0, 3).toLowerCase()), Number(d[2]), referenceDate);
    if (date) text = cut(text, d.index, d[0].length);
  } else {
    const w = WEEKDAY_RE.exec(text);
    if (w) {
      const index = WEEKDAYS.indexOf((w[1] ?? w[2]).toLowerCase());
      const matches = WEDDING_DAYS.filter((day) => new Date(`${day}T00:00:00Z`).getUTCDay() === index);
      date = matches.find((day) => day >= referenceDate) ?? matches[0] ?? null;
      if (date) text = cut(text, w.index, w[0].length);
    }
  }

  let startMin: number | null = null;
  let endMin: number | null = null;
  const r = RANGE_RE.exec(text);
  if (r && (r[3] || r[6])) {
    const end = toMinutes(r[4], r[5], r[6] ?? r[3]);
    let start = toMinutes(r[1], r[2], r[3] ?? r[6]);
    if (start !== null && end !== null && !r[3] && start > end && start >= 720) start -= 720;
    if (start !== null && end !== null) {
      startMin = start;
      endMin = resolveEnd(start, end);
      if (endMin !== null && endMin <= start) endMin = null;
      text = cut(text, r.index, r[0].length);
    }
  }
  if (startMin === null) {
    const noon = /(?:\bat\s+)?\bnoon\b/i.exec(text);
    if (noon) {
      startMin = DAY / 2;
      text = cut(text, noon.index, noon[0].length);
    } else {
      for (const m of text.matchAll(SINGLE_RE)) {
        const [, prefix, h, mm, meridiem] = m;
        if (!meridiem && !prefix) continue;
        const value = toMinutes(h, mm, meridiem ?? guess(h));
        if (value === null) continue;
        startMin = value;
        text = cut(text, m.index ?? 0, m[0].length);
        break;
      }
    }
  }

  const title = text.replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/^[\s,:\-–]+|[\s,:\-–]+$/g, '');
  return { title: title.charAt(0).toUpperCase() + title.slice(1), assigneeIds, date, startMin, endMin };
}

/** One task per line, ignoring bullets and numbering from pasted notes. */
export function listLines(input: string): string[] {
  return input.split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•–]\s*|\d{1,2}[.)]\s+)?(?:\[[ xX]?\]\s*|[☐☑✅]\s*)?/, '').trim())
    .filter(Boolean);
}

export function parseList(input: string, people: Person[], referenceDate: string): ParsedTask[] {
  return listLines(input)
    .map((line) => {
      const parsed = parseQuickAdd(line.slice(0, 200), people, referenceDate);
      return parsed.title ? parsed : { title: line.slice(0, 200), assigneeIds: [], date: null, startMin: null, endMin: null };
    });
}
