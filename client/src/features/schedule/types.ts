export const CATEGORIES = [
  'Travel', 'Prep & beauty', 'Dance', 'Ritual', 'Food & drink',
  'Party', 'Logistics', 'Rest & buffer', 'Photos',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const PUJA_LISTS = ['Graha Shanti', 'Wedding'] as const;
export type PujaList = (typeof PUJA_LISTS)[number];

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
  priestConfirmed: boolean;
  packed: boolean;
  ownerId: string | null;
}
export type PujaChange = Partial<Pick<PujaItem, 'item' | 'priestConfirmed' | 'packed' | 'ownerId'>>;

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
  withNames: string[];
}
export interface PersonalSchedule {
  name: string;
  events: PersonalEvent[];
  tasks: PersonalTask[];
  fullSchedule: boolean;
  pujaItems: { id: string; list: PujaList; item: string; packed: boolean }[];
  contacts: { id: string; name: string; role: string; phone: string }[];
}
