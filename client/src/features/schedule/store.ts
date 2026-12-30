import { eventFields, taskFields } from './model';
import { DAY, MAX_MINUTE } from './time';
import type { DeletedItem, EventFields, MoveSet, Person, PersonDetails, PujaChange, PujaItem, PujaList, ScheduleData, ScheduleEvent, ScheduleTask, TaskFields } from './types';

interface EventChange { event: ScheduleEvent; tasks: ScheduleTask[] }

export interface ScheduleApi {
  load(): Promise<ScheduleData>;
  loadDeleted(): Promise<{ items: DeletedItem[] }>;
  bagPuja(list: PujaList, bag: string): Promise<{ items: PujaItem[] }>;
  createEvent(id: string, f: EventFields): Promise<ScheduleEvent>;
  updateEvent(id: string, revision: number, f: EventFields): Promise<EventChange>;
  deleteEvent(id: string): Promise<{ tasks: ScheduleTask[] }>;
  restoreEvent(id: string): Promise<EventChange>;
  createTask(id: string, f: TaskFields): Promise<ScheduleTask>;
  updateTask(id: string, revision: number, f: TaskFields): Promise<ScheduleTask>;
  setDone(id: string, done: boolean): Promise<ScheduleTask>;
  deleteTask(id: string): Promise<unknown>;
  restoreTask(id: string): Promise<ScheduleTask>;
  createPerson(name: string): Promise<Person>;
  updatePerson(id: string, details: PersonDetails): Promise<Person>;
  move(moves: MoveSet): Promise<{ events: ScheduleEvent[]; tasks: ScheduleTask[] }>;
  assign(taskIds: string[], personId: string): Promise<{ tasks: ScheduleTask[] }>;
  assignPuja(list: PujaList, ownerId: string): Promise<{ items: PujaItem[] }>;
  deletePerson(id: string): Promise<unknown>;
  issueLink(id: string): Promise<Person>;
  revokeLink(id: string): Promise<Person>;
  createPuja(list: PujaList, item: string, extra?: Pick<PujaChange, 'ownerId' | 'bag'>): Promise<PujaItem>;
  updatePuja(id: string, change: PujaChange): Promise<PujaItem>;
  deletePuja(id: string): Promise<unknown>;
}

export interface Toast { id: number; kind: 'info' | 'error'; message: string; undo?: () => void }

export interface StoreState {
  data: ScheduleData | null;
  loadError: string | null;
  saving: number;
  refreshing: boolean;
  toast: Toast | null;
  /** When the copy on screen was saved, while the server can't be reached. Edits are blocked. */
  offlineSince: number | null;
}

export interface ScheduleCache {
  read(): { data: ScheduleData; savedAt: number } | null;
  write(data: ScheduleData, savedAt: number): void;
}

const OFFLINE_MESSAGE = "You're offline. Changes can be made once you're back online.";
const SLOW_LOAD_MS = 4000;

interface Errors { message(err: unknown, fallback: string): string; status(err: unknown): number | null }

function upsert<T extends { id: string }>(list: T[], ...items: T[]): T[] {
  const incoming = new Map(items.map((i) => [i.id, i]));
  const merged = list.map((i) => incoming.get(i.id) ?? i);
  const known = new Set(list.map((i) => i.id));
  return [...merged, ...items.filter((i) => !known.has(i.id))];
}
const without = <T extends { id: string }>(list: T[], id: string) => list.filter((i) => i.id !== id);
const patch = <T extends { id: string }>(list: T[], id: string, change: Partial<T>) => list.map((i) => (i.id === id ? { ...i, ...change } : i));

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Holds the schedule for the admin screen. Writes to the same item run one at a
 * time, and background refreshes never overwrite writes that are in flight.
 */
export function createScheduleStore(api: ScheduleApi, errors: Errors, cache?: ScheduleCache) {
  let state: StoreState = { data: null, loadError: null, saving: 0, refreshing: false, toast: null, offlineSince: null };
  let savedAt = 0;
  const listeners = new Set<() => void>();
  const queues = new Map<string, Promise<unknown>>();
  const pendingById = new Map<string, number>();
  /** Last revision confirmed by the server, used by queued nudges. */
  const confirmed = new Map<string, number>();
  let writes = 0;
  let toastId = 0;

  const set = (change: Partial<StoreState>) => {
    state = { ...state, ...change };
    if (cache && change.data && state.offlineSince === null) {
      savedAt = Date.now();
      cache.write(change.data, savedAt);
    }
    listeners.forEach((l) => l());
  };
  const edit = (fn: (d: ScheduleData) => Partial<ScheduleData>) => {
    if (state.data) set({ data: { ...state.data, ...fn(state.data) } });
  };
  const notify = (message: string, kind: Toast['kind'] = 'info', undo?: () => void) => set({ toast: { id: ++toastId, kind, message, undo } });
  const dismiss = () => set({ toast: null });

  async function refresh(quiet = false) {
    if (quiet && (state.saving > 0 || state.refreshing)) return;
    const seen = writes;
    if (!quiet) set({ refreshing: true, loadError: null });
    const showSaved = () => {
      const saved = state.data ? null : cache?.read();
      if (saved) { savedAt = saved.savedAt; set({ data: saved.data, offlineSince: saved.savedAt, loadError: null }); }
    };
    const slow = cache && !state.data ? setTimeout(showSaved, SLOW_LOAD_MS) : undefined;
    try {
      const data = await api.load();
      if (seen === writes && state.saving === 0) {
        for (const item of [...data.events, ...data.tasks]) confirmed.set(item.id, item.revision);
        set({ data, loadError: null, offlineSince: null, ...(state.toast?.message === OFFLINE_MESSAGE ? { toast: null } : {}) });
      } else if (!quiet) {
        await Promise.allSettled([...queues.values()]);
        if (state.saving === 0) await refresh(true);
      }
    } catch (err) {
      const message = errors.message(err, "Couldn't load the schedule.");
      const status = errors.status(err);
      if (cache && (status === null || status >= 500)) {
        showSaved();
        if (state.data) { set({ offlineSince: savedAt }); return; }
      }
      if (!state.data) set({ loadError: message });
      else if (!quiet) notify(message, 'error');
    } finally {
      clearTimeout(slow);
      if (!quiet) set({ refreshing: false });
    }
  }

  function enqueue<T>(key: string, run: () => Promise<T>): Promise<T> {
    if (state.offlineSince !== null) return Promise.reject(new OfflineError());
    writes++;
    pendingById.set(key, (pendingById.get(key) ?? 0) + 1);
    set({ saving: state.saving + 1 });
    const next = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(run);
    queues.set(key, next);
    const settle = () => {
      const left = (pendingById.get(key) ?? 1) - 1;
      if (left === 0) { pendingById.delete(key); queues.delete(key); } else pendingById.set(key, left);
      set({ saving: state.saving - 1 });
    };
    next.then(settle, settle);
    return next;
  }
  const isLast = (key: string) => (pendingById.get(key) ?? 0) <= 1;

  function saveTask(task: ScheduleTask) {
    confirmed.set(task.id, task.revision);
    edit((d) => ({ tasks: upsert(d.tasks, task) }));
  }
  function saveEvent(event: ScheduleEvent, tasks: ScheduleTask[] = []) {
    confirmed.set(event.id, event.revision);
    for (const t of tasks) confirmed.set(t.id, t.revision);
    edit((d) => ({ events: upsert(d.events, event), tasks: upsert(d.tasks, ...tasks) }));
  }
  const savePerson = (p: Person) => {
    edit((d) => ({ people: upsert(d.people, p).sort((a, b) => a.name.localeCompare(b.name)) }));
    return p;
  };

  function fail(err: unknown, fallback: string) {
    notify(err instanceof OfflineError ? OFFLINE_MESSAGE : errors.message(err, fallback), 'error');
    void refresh(true);
  }

  /** Runs a write, reporting failure in a toast. Resolves to null on failure. */
  async function attempt<T>(key: string, fallback: string, run: () => Promise<T>, rollback?: () => void): Promise<T | null> {
    try {
      return await enqueue(key, run);
    } catch (err) {
      rollback?.();
      fail(err, fallback);
      return null;
    }
  }

  /** Editor saves report errors inline, so they reject with a readable message. */
  async function submit<T>(key: string, run: () => Promise<T>): Promise<T> {
    try {
      return await enqueue(key, run);
    } catch (err) {
      if (err instanceof OfflineError) throw new SaveError(OFFLINE_MESSAGE, null);
      const status = errors.status(err);
      if (status === 409 || status === 404) void refresh(true);
      throw new SaveError(errors.message(err, "Couldn't save."), status);
    }
  }

  const findTask = (id: string) => state.data?.tasks.find((t) => t.id === id);
  const findEvent = (id: string) => state.data?.events.find((e) => e.id === id);

  const store = {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getState: () => state,
    refresh, notify, dismiss,

    createTask: (id: string, f: TaskFields) => submit(id, async () => { const t = await api.createTask(id, f); saveTask(t); return t; }),
    updateTask: (id: string, revision: number, f: TaskFields) => submit(id, async () => { const t = await api.updateTask(id, revision, f); saveTask(t); return t; }),
    createEvent: (id: string, f: EventFields) => submit(id, async () => { const e = await api.createEvent(id, f); saveEvent(e); return e; }),
    updateEvent: (id: string, revision: number, f: EventFields) => submit(id, async () => { const r = await api.updateEvent(id, revision, f); saveEvent(r.event, r.tasks); return r.event; }),
    addPerson: (name: string) => submit(`person:${name.toLowerCase()}`, async () => savePerson(await api.createPerson(name))),
    updatePerson: (id: string, details: PersonDetails) => submit(id, async () => savePerson(await api.updatePerson(id, details))),

    async move(moves: MoveSet, message: string) {
      const back: MoveSet = {
        events: moves.events.flatMap((m) => {
          const e = findEvent(m.id);
          return e ? [{ id: m.id, revision: m.revision + 1, startMin: e.startMin, endMin: e.endMin }] : [];
        }),
        tasks: moves.tasks.flatMap((m) => {
          const t = findTask(m.id);
          return t && t.startMin !== null ? [{ id: m.id, revision: m.revision + 1, startMin: t.startMin, endMin: t.endMin }] : [];
        }),
      };
      const apply = async (set: MoveSet) => {
        const r = await api.move(set);
        for (const item of [...r.events, ...r.tasks]) confirmed.set(item.id, item.revision);
        edit((d) => ({ events: upsert(d.events, ...r.events), tasks: upsert(d.tasks, ...r.tasks) }));
      };
      try {
        await submit('move', () => apply(moves));
      } catch (err) {
        void refresh(true);
        throw err;
      }
      notify(message, 'info', () => {
        dismiss();
        void attempt('move', "Couldn't undo that change.", () => apply(back));
      });
    },

    assign(taskIds: string[], personId: string) {
      const name = state.data?.people.find((p) => p.id === personId)?.name ?? 'them';
      void attempt('assign', "Couldn't assign that.", async () => {
        const { tasks } = await api.assign(taskIds, personId);
        tasks.forEach(saveTask);
        if (tasks.length < taskIds.length) void refresh();
        if (tasks.length === 0) return;
        notify(`Assigned ${tasks.length === 1 ? `“${tasks[0].title}”` : `${tasks.length} tasks`} to ${name}`, 'info', () => {
          dismiss();
          for (const t of tasks) {
            void attempt(t.id, "Couldn't undo that.", async () => saveTask(await api.updateTask(t.id, t.revision, { ...taskFields(t), assigneeIds: [] })));
          }
        });
      });
    },

    /** Creates several tasks. Each keeps its id, so retrying after a partial failure adds no duplicates. */
    async createTasks(list: { id: string; fields: TaskFields }[]) {
      for (const { id, fields } of list) await store.createTask(id, fields);
      notify(`Added ${list.length} ${list.length === 1 ? 'task' : 'tasks'}`, 'info', () => {
        dismiss();
        for (const { id } of list) {
          void attempt(id, "Couldn't undo that.", async () => {
            await api.deleteTask(id);
            edit((d) => ({ tasks: without(d.tasks, id) }));
          });
        }
      });
    },

    toggleTask(id: string) {
      const task = findTask(id);
      if (!task) return;
      const done = !task.done;
      const apply = (value: boolean, completedBy: string) => edit((d) => ({ tasks: patch(d.tasks, id, { done: value, completedBy }) }));
      apply(done, done ? 'Admin' : '');
      void attempt(id, "Couldn't update that task.", async () => {
        const saved = await api.setDone(id, done);
        if (isLast(id)) apply(saved.done, saved.completedBy);
      }, () => { if (!pendingById.has(id)) apply(task.done, task.completedBy); });
    },

    nudgeEvent(id: string, delta: number) {
      const event = findEvent(id);
      if (!event) return;
      const startMin = event.startMin + delta;
      const endMin = event.endMin + delta;
      if (startMin < 0 || startMin >= DAY || endMin > MAX_MINUTE) {
        notify("That event can't move any further on this day.", 'error');
        return;
      }
      const fields = { ...eventFields(event), startMin, endMin };
      edit((d) => ({ events: patch(d.events, id, { startMin, endMin }) }));
      void attempt(id, "Couldn't move that event.", async () => {
        const r = await api.updateEvent(id, confirmed.get(id) ?? event.revision, fields);
        if (isLast(id)) saveEvent(r.event, r.tasks);
        else {
          confirmed.set(r.event.id, r.event.revision);
          edit((d) => ({ tasks: upsert(d.tasks, ...r.tasks) }));
        }
      }, () => edit((d) => ({ events: upsert(d.events, { ...event, revision: confirmed.get(id) ?? event.revision }) })));
    },

    deleteTask(id: string) {
      const task = findTask(id);
      if (!task) return;
      edit((d) => ({ tasks: without(d.tasks, id) }));
      void attempt(id, "Couldn't delete that task.", async () => {
        await api.deleteTask(id);
        notify(`Deleted “${task.title}”`, 'info', () => {
          dismiss();
          void attempt(id, "Couldn't restore that task.", async () => saveTask(await api.restoreTask(id)));
        });
      }, () => edit((d) => ({ tasks: upsert(d.tasks, task) })));
    },

    deleteEvent(id: string) {
      const event = findEvent(id);
      if (!event) return;
      void attempt(id, "Couldn't delete that event.", async () => {
        const { tasks } = await api.deleteEvent(id);
        edit((d) => ({ events: without(d.events, id), tasks: upsert(d.tasks, ...tasks) }));
        const kept = tasks.length ? ` Its ${tasks.length === 1 ? 'task was' : `${tasks.length} tasks were`} kept.` : '';
        notify(`Deleted “${event.title}”.${kept}`, 'info', () => {
          dismiss();
          void attempt(id, "Couldn't restore that event.", async () => { const r = await api.restoreEvent(id); saveEvent(r.event, r.tasks); });
        });
      });
    },

    loadDeleted: () => api.loadDeleted().then((r) => r.items),
    restore: (item: DeletedItem) => attempt(item.id, "Couldn't restore that.", async () => {
      if (item.kind === 'event') { const r = await api.restoreEvent(item.id); saveEvent(r.event, r.tasks); } else saveTask(await api.restoreTask(item.id));
      notify(`Restored “${item.title}”`);
      return true;
    }),

    issueLink: (id: string) => attempt(id, "Couldn't create the link.", async () => savePerson(await api.issueLink(id))),
    revokeLink: (id: string) => attempt(id, "Couldn't turn off the link.", async () => savePerson(await api.revokeLink(id))),
    async deletePerson(id: string) {
      await attempt(id, "Couldn't remove that person.", async () => {
        await api.deletePerson(id);
        edit((d) => ({ people: without(d.people, id) }));
      });
      await refresh(true);
    },

    addPuja: (list: PujaList, item: string, extra?: Pick<PujaChange, 'ownerId' | 'bag'>) => attempt(`puja:${list}`, "Couldn't add that item.", async () => {
      const created = await api.createPuja(list, item, extra);
      edit((d) => ({ pujaItems: upsert(d.pujaItems, created) }));
      return created;
    }),
    updatePuja(item: PujaItem, change: PujaChange) {
      edit((d) => ({ pujaItems: patch<PujaItem>(d.pujaItems, item.id, change) }));
      void attempt(item.id, "Couldn't update that item.", async () => {
        const saved = await api.updatePuja(item.id, change);
        if (isLast(item.id)) edit((d) => ({ pujaItems: upsert(d.pujaItems, saved) }));
      }, () => edit((d) => ({ pujaItems: upsert(d.pujaItems, item) })));
    },
    assignPuja: (list: PujaList, ownerId: string) => attempt(`puja:${list}`, "Couldn't assign those items.", async () => {
      const { items } = await api.assignPuja(list, ownerId);
      edit((d) => ({ pujaItems: upsert(d.pujaItems, ...items) }));
    }),
    bagPuja: (list: PujaList, bag: string) => attempt(`puja:${list}`, "Couldn't set the bag.", async () => {
      const { items } = await api.bagPuja(list, bag);
      edit((d) => ({ pujaItems: upsert(d.pujaItems, ...items) }));
    }),
    deletePuja(item: PujaItem) {
      edit((d) => ({ pujaItems: without(d.pujaItems, item.id) }));
      void attempt(item.id, "Couldn't delete that item.", async () => {
        await api.deletePuja(item.id);
        notify(`Deleted “${item.item}”`, 'info', () => {
          dismiss();
          void store.addPuja(item.list, item.item).then((created) => {
            if (created) store.updatePuja(created, { priestConfirmed: item.priestConfirmed, packed: item.packed, ownerId: item.ownerId, bag: item.bag });
          });
        });
      }, () => edit((d) => ({ pujaItems: upsert(d.pujaItems, item) })));
    },
  };
  return store;
}

class OfflineError extends Error {}

export class SaveError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null) {
    super(message);
    this.status = status;
  }
}

export type ScheduleStore = ReturnType<typeof createScheduleStore>;
