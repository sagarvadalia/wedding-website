export const CATEGORIES = [
  'Travel', 'Prep & beauty', 'Dance', 'Ritual', 'Food & drink',
  'Party', 'Logistics', 'Rest & buffer', 'Photos',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const PUJA_LISTS = ['Graha Shanti', 'Wedding'] as const;
/** The two puja lists, or any custom packing list. */
export type PujaList = string;
export const isPujaList = (list: string) => PUJA_LISTS.some((l) => l === list);

export interface EventFields {
  date: string;
  startMin: number;
  endMin: number;
  title: string;
  category: Category;
  location: string;
  notes: string;
  assigneeIds: string[];
  tentative: boolean;
}
export interface ScheduleEvent extends EventFields {
  id: string;
  revision: number;
}

export interface TaskFields {
  title: string;
  assigneeIds: string[];
  eventId: string | null;
  date: string | null;
  startMin: number | null;
  endMin: number | null;
  /** Own day for a task attached to an event. */
  dueDate: string | null;
  waitingOn: string;
  followUpDate: string | null;
  location: string;
  notes: string;
}
export interface ScheduleTask extends TaskFields {
  id: string;
  done: boolean;
  completedBy: string;
  revision: number;
}

export interface PersonDetails {
  name: string;
  role: string;
  phone: string;
  keyContact: boolean;
  seesFullSchedule: boolean;
}
export interface Person extends PersonDetails {
  id: string;
  color: number;
  shareToken: string | null;
}

export interface PujaItem {
  id: string;
  list: PujaList;
  item: string;
  bag: string;
  priestConfirmed: boolean;
  packed: boolean;
  ownerId: string | null;
}
export type PujaChange = Partial<Pick<PujaItem, 'item' | 'bag' | 'priestConfirmed' | 'packed' | 'ownerId'>>;

export interface Move { id: string; revision: number; startMin: number; endMin: number | null }
export interface MoveSet { events: (Move & { endMin: number })[]; tasks: Move[] }

export interface ScheduleData {
  events: ScheduleEvent[];
  tasks: ScheduleTask[];
  people: Person[];
  pujaItems: PujaItem[];
}

export interface PersonalEvent {
  id: string;
  title: string;
  date: string;
  startMin: number;
  endMin: number;
  category: Category;
  location: string;
  mine: boolean;
  tentative: boolean;
}
export interface PersonalTask {
  id: string;
  title: string;
  date: string | null;
  startMin: number | null;
  endMin: number | null;
  location: string;
  notes: string;
  done: boolean;
  eventTitle: string;
  waitingOn?: string;
  withNames: string[];
}
export interface PersonalSchedule {
  name: string;
  events: PersonalEvent[];
  tasks: PersonalTask[];
  fullSchedule: boolean;
  pujaItems: { id: string; list: PujaList; item: string; bag?: string; packed: boolean }[];
  contacts: { id: string; name: string; role: string; phone: string }[];
}

export interface DeletedItem { kind: 'event' | 'task'; id: string; title: string; date: string | null; deletedAt: string }
