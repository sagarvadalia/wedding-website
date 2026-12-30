import { createContext, useContext } from 'react';
import type { Conflict, ResolvedTask } from './model';
import type { Clock } from './planning';
import type { ScheduleStore } from './store';
import type { Category, EventFields, PujaItem, Person, ScheduleData, ScheduleEvent, ScheduleTask, TaskFields } from './types';

export type Editor =
  | { kind: 'task'; existing: ScheduleTask | null; fields: TaskFields }
  | { kind: 'event'; existing: ScheduleEvent | null; fields: EventFields }
  | { kind: 'list'; date: string | null; assigneeIds: string[]; text: string }
  | { kind: 'shift'; date: string; from: number | null }
  | { kind: 'person'; person: Person }
  | { kind: 'item'; item: PujaItem }
  | { kind: 'packingList' }
  | { kind: 'deleted' };

export interface ScheduleContextValue {
  store: ScheduleStore;
  data: ScheduleData;
  tasks: ResolvedTask[];
  people: Map<string, Person>;
  events: Map<string, ScheduleEvent>;
  conflicts: Map<string, Conflict[]>;
  days: string[];
  guestNames: string[];
  now: Clock;
  openEditor: (editor: Editor) => void;
}

export const ScheduleContext = createContext<ScheduleContextValue | null>(null);

export function useSchedule(): ScheduleContextValue {
  const value = useContext(ScheduleContext);
  if (!value) throw new Error('useSchedule must be used inside ScheduleAdmin');
  return value;
}

/** Accent and tint per category. The category name is always available as text too. */
export const CATEGORY_STYLE: Record<Category, { accent: string; tint: string }> = {
  Travel: { accent: '#3b6fb6', tint: '#eef4fc' },
  'Prep & beauty': { accent: '#c2508a', tint: '#fcf0f6' },
  Dance: { accent: '#5b62c9', tint: '#f1f1fc' },
  Ritual: { accent: '#c08a12', tint: '#fdf6e3' },
  'Food & drink': { accent: '#1f8a78', tint: '#ebf7f4' },
  Party: { accent: '#8a55c2', tint: '#f6f0fc' },
  Logistics: { accent: '#a8693a', tint: '#faf2ea' },
  'Rest & buffer': { accent: '#8a94a3', tint: '#f4f5f7' },
  Photos: { accent: '#2386a8', tint: '#ecf6fa' },
};

const PERSON_COLORS = [
  ['#dbeafe', '#1e40af'], ['#fce7f3', '#9d174d'], ['#dcfce7', '#166534'], ['#ffedd5', '#9a3412'], ['#ede9fe', '#5b21b6'],
  ['#ccfbf1', '#115e59'], ['#fef3c7', '#854d0e'], ['#ffe4e6', '#9f1239'], ['#e0e7ff', '#3730a3'], ['#ecfccb', '#3f6212'],
];

export function personStyle(color: number) {
  const [backgroundColor, text] = PERSON_COLORS[color % PERSON_COLORS.length];
  return { backgroundColor, color: text };
}

export const fieldClass = 'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-ocean-caribbean focus:outline-none focus:ring-2 focus:ring-ocean-caribbean/30 disabled:bg-slate-100 disabled:text-slate-500';

export function shareUrl(token: string): string {
  return `${window.location.origin}/my-tasks#${token}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const UNASSIGNED = 'unassigned';
