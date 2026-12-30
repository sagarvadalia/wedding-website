import { randomBytes } from 'node:crypto';
import * as Sentry from '@sentry/node';
import { Types } from 'mongoose';
import ScheduleEvent, { type IScheduleEvent } from '../models/ScheduleEvent.js';
import ScheduleTask, { type IScheduleTask } from '../models/ScheduleTask.js';
import SchedulePerson, { type ISchedulePerson } from '../models/SchedulePerson.js';
import PujaItem, { type IPujaItem } from '../models/PujaItem.js';
import type { CreateEventBody, CreatePujaBody, CreateTaskBody, MoveBody, UpdateEventBody, UpdatePersonBody, UpdatePujaBody, UpdateTaskBody } from '../schemas/schedule.js';
import { HttpError } from '../utils/errors.js';
import { MINUTES_PER_DAY, PERSON_COLOR_COUNT, eventTimingError, normalizeTask, personKey, shiftTiming, taskTimingError } from './domain.js';
import { ensureScheduleSeeded, isDuplicateKey, type ScheduleSeedReport } from './seed.js';

type Doc<T> = T & { _id: Types.ObjectId };
const LIVE = { deletedAt: null };
const AFTER = { returnDocument: 'after' } as const;

const ids = (list: Types.ObjectId[] | undefined) => (list ?? []).map(String);

function toEvent(e: Doc<IScheduleEvent>) {
  return {
    id: String(e._id),
    date: e.date,
    startMin: e.startMin,
    endMin: e.endMin,
    title: e.title,
    category: e.category,
    location: e.location ?? '',
    notes: e.notes ?? '',
    assigneeIds: ids(e.assigneeIds),
    tentative: e.tentative ?? false,
    revision: e.revision ?? 0,
  };
}

function toTask(t: Doc<IScheduleTask>) {
  return {
    id: String(t._id),
    title: t.title,
    assigneeIds: ids(t.assigneeIds),
    eventId: t.eventId ? String(t.eventId) : null,
    date: t.date ?? null,
    dueDate: t.dueDate ?? null,
    waitingOn: t.waitingOn ?? '',
    followUpDate: t.followUpDate ?? null,
    startMin: t.startMin ?? null,
    endMin: t.endMin ?? null,
    location: t.location ?? '',
    notes: t.notes ?? '',
    done: t.done ?? false,
    completedBy: t.completedBy ?? '',
    revision: t.revision ?? 0,
  };
}

function toPerson(p: Doc<ISchedulePerson>) {
  return {
    id: String(p._id), name: p.name, color: p.color ?? 0, shareToken: p.shareToken ?? null,
    role: p.role ?? '', phone: p.phone ?? '', keyContact: p.keyContact ?? false, seesFullSchedule: p.seesFullSchedule ?? false,
  };
}

function toPuja(p: Doc<IPujaItem>) {
  return { id: String(p._id), list: p.list, item: p.item, bag: p.bag ?? '', priestConfirmed: p.priestConfirmed ?? false, packed: p.packed ?? false, ownerId: p.ownerId ? String(p.ownerId) : null };
}

const revisionFilter = (revision: number) => (revision === 0 ? { $in: [0, null] } : revision);

function found<T>(value: T | null, what: string): T {
  if (value === null) throw new HttpError(404, `${what} no longer exists`);
  return value;
}

function stale(what: string): HttpError {
  return new HttpError(409, `Someone else changed this ${what}. The latest version has been loaded.`);
}

async function assertAssignees(assigneeIds: string[]): Promise<void> {
  if (assigneeIds.length === 0) return;
  const count = await SchedulePerson.countDocuments({ _id: { $in: assigneeIds } });
  if (count !== assigneeIds.length) throw new HttpError(400, 'One of the selected people no longer exists');
}

async function assertEvent(eventId: string | null): Promise<void> {
  if (eventId && !(await ScheduleEvent.exists({ _id: eventId, ...LIVE }))) {
    throw new HttpError(400, 'The linked event no longer exists');
  }
}

export async function loadSchedule(): Promise<{ schedule: ReturnType<typeof toSchedule>; seed: ScheduleSeedReport }> {
  return Sentry.startSpan({ name: 'schedule.load', op: 'function' }, async (span) => {
    const seed = await ensureScheduleSeeded();
    const [events, tasks, people, pujaItems] = await Sentry.startSpan({
      name: 'schedule.load.read',
      op: 'db.query',
      attributes: { 'db.system.name': 'mongodb', 'db.operation.name': 'find' },
    }, () => Promise.all([
      ScheduleEvent.find(LIVE).sort({ date: 1, startMin: 1 }).lean(),
      ScheduleTask.find(LIVE).sort({ createdAt: 1, _id: 1 }).lean(),
      SchedulePerson.find().sort({ nameKey: 1 }).lean(),
      PujaItem.find().sort({ sortOrder: 1, _id: 1 }).lean(),
    ]));
    const schedule = toSchedule(events, tasks, people, pujaItems);
    span.setAttributes({
      'schedule.seed.skipped': seed.skipped,
      'schedule.seed.marker': seed.marker,
      'schedule.event_count': schedule.events.length,
      'schedule.task_count': schedule.tasks.length,
      'schedule.person_count': schedule.people.length,
      'schedule.packing_count': schedule.pujaItems.length,
    });
    return { schedule, seed };
  });
}

function toSchedule(
  events: Doc<IScheduleEvent>[],
  tasks: Doc<IScheduleTask>[],
  people: Doc<ISchedulePerson>[],
  pujaItems: Doc<IPujaItem>[],
) {
  return {
    events: events.map(toEvent),
    tasks: tasks.map(toTask),
    people: people.map(toPerson),
    pujaItems: pujaItems.map(toPuja),
  };
}

const DETACHED_RESET = { detachedFrom: null, detachedInheritedTime: false, detachedDueDate: null };

export async function loadDeleted() {
  const gone = { deletedAt: { $ne: null } };
  const [events, tasks] = await Promise.all([
    ScheduleEvent.find(gone).sort({ deletedAt: -1 }).limit(100).lean(),
    ScheduleTask.find(gone).sort({ deletedAt: -1 }).limit(100).lean(),
  ]);
  const linked = await ScheduleEvent.find({ _id: { $in: tasks.flatMap((t) => t.eventId ?? []) } }).select('date').lean();
  const dayOf = new Map(linked.map((e) => [String(e._id), e.date]));
  const items = [
    ...events.map((e) => ({ kind: 'event', id: String(e._id), title: e.title, date: e.date, deletedAt: e.deletedAt?.toISOString() ?? '' })),
    ...tasks.map((t) => ({
      kind: 'task', id: String(t._id), title: t.title,
      date: t.dueDate ?? t.date ?? dayOf.get(String(t.eventId)) ?? null,
      deletedAt: t.deletedAt?.toISOString() ?? '',
    })),
  ];
  return { items: items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)).slice(0, 100) };
}

/* ---------- Events ---------- */

export async function createEvent({ id, ...fields }: CreateEventBody) {
  const existing = await ScheduleEvent.findById(id).lean();
  if (existing) return toEvent(existing);
  await assertAssignees(fields.assigneeIds);
  try {
    return toEvent((await ScheduleEvent.create({ _id: id, ...fields })).toObject());
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return toEvent(found(await ScheduleEvent.findById(id).lean(), 'Event'));
  }
}

export async function updateEvent(id: string, { revision, ...fields }: UpdateEventBody) {
  await assertAssignees(fields.assigneeIds);
  const before = found(await ScheduleEvent.findOne({ _id: id, ...LIVE }).lean(), 'Event');
  const after = await ScheduleEvent.findOneAndUpdate(
    { _id: id, ...LIVE, revision: revisionFilter(revision) },
    { $set: { ...fields, revision: revision + 1 } },
    AFTER,
  ).lean();
  if (!after) throw stale('event');

  return { event: toEvent(after), tasks: await shiftLinkedTasks(id, after.startMin - before.startMin) };
}

async function shiftLinkedTasks(id: string, delta: number) {
  if (delta === 0) return [];
  const linked = await ScheduleTask.find({ eventId: id, dueDate: null, startMin: { $ne: null } }).lean();
  const moved = await Promise.all(linked.map((t) => ScheduleTask.findOneAndUpdate(
    { _id: t._id },
    { $set: shiftTiming(t.startMin ?? 0, t.endMin ?? null, delta), $inc: { revision: 1 } },
    AFTER,
  ).lean()));
  return moved.flatMap((t) => (t && !t.deletedAt ? [toTask(t)] : []));
}

/** Moves several events and standalone tasks together. Everything is checked before anything is written. */
export async function moveItems({ events, tasks }: MoveBody) {
  const [storedEvents, storedTasks] = await Promise.all([
    ScheduleEvent.find({ _id: { $in: events.map((e) => e.id) }, ...LIVE }).lean(),
    ScheduleTask.find({ _id: { $in: tasks.map((t) => t.id) }, ...LIVE }).lean(),
  ]);
  const eventById = new Map(storedEvents.map((e) => [String(e._id), e]));
  const taskById = new Map(storedTasks.map((t) => [String(t._id), t]));

  const eventMoves = events.map((m) => {
    const before = found(eventById.get(m.id) ?? null, 'Event');
    if ((before.revision ?? 0) !== m.revision) throw stale('schedule');
    const problem = eventTimingError(m.startMin, m.endMin);
    if (problem) throw new HttpError(400, `${before.title}: ${problem}`);
    return { ...m, delta: m.startMin - before.startMin };
  });
  for (const m of tasks) {
    const before = found(taskById.get(m.id) ?? null, 'Task');
    if ((before.revision ?? 0) !== m.revision) throw stale('schedule');
    if (before.eventId && !before.dueDate) throw new HttpError(400, 'Linked tasks move with their event');
    // A linked task with its own due date keeps that day, so its time is checked against the due date.
    const problem = taskTimingError({
      eventId: before.eventId ? String(before.eventId) : null,
      date: before.date ?? null,
      dueDate: before.dueDate ?? null,
      startMin: m.startMin,
      endMin: m.endMin,
    });
    if (problem) throw new HttpError(400, `${before.title}: ${problem}`);
  }

  const movedEvents = await Promise.all(eventMoves.map(async (m) => {
    const after = await ScheduleEvent.findOneAndUpdate(
      { _id: m.id, ...LIVE, revision: revisionFilter(m.revision) },
      { $set: { startMin: m.startMin, endMin: m.endMin, revision: m.revision + 1 } }, AFTER,
    ).lean();
    if (!after) throw stale('schedule');
    return { event: toEvent(after), tasks: await shiftLinkedTasks(m.id, m.delta) };
  }));
  const movedTasks = await Promise.all(tasks.map(async (m) => {
    const after = await ScheduleTask.findOneAndUpdate(
      { _id: m.id, ...LIVE, revision: m.revision },
      { $set: { startMin: m.startMin, endMin: m.endMin, ...DETACHED_RESET, revision: m.revision + 1 } }, AFTER,
    ).lean();
    if (!after) throw stale('schedule');
    return toTask(after);
  }));
  return { events: movedEvents.map((m) => m.event), tasks: [...movedEvents.flatMap((m) => m.tasks), ...movedTasks] };
}

export async function deleteEvent(id: string) {
  const event = found(await ScheduleEvent.findOneAndUpdate(
    { _id: id, ...LIVE }, { $set: { deletedAt: new Date() } }, AFTER,
  ).lean(), 'Event');

  const linked = await ScheduleTask.find({ eventId: id }).lean();
  const detached = await Promise.all(linked.map((t) => {
    if (t.dueDate) {
      return ScheduleTask.findOneAndUpdate({ _id: t._id }, {
        $set: { eventId: null, date: t.dueDate, dueDate: null, detachedFrom: event._id, detachedInheritedTime: false, detachedDueDate: t.dueDate },
        $inc: { revision: 1 },
      }, AFTER).lean();
    }
    const inherited = t.startMin === null || t.startMin === undefined;
    const timing = shiftTiming(
      inherited ? event.startMin : (t.startMin ?? event.startMin),
      inherited ? event.endMin : (t.endMin ?? null),
      0,
    );
    // Standalone tasks must start within their day.
    const overflow = Math.max(0, timing.startMin - (MINUTES_PER_DAY - 15));
    return ScheduleTask.findOneAndUpdate({ _id: t._id }, {
      $set: {
        ...shiftTiming(timing.startMin, timing.endMin, -overflow),
        eventId: null,
        date: event.date,
        detachedFrom: event._id,
        detachedInheritedTime: inherited,
      },
      $inc: { revision: 1 },
    }, AFTER).lean();
  }));
  return { tasks: detached.flatMap((t) => (t && !t.deletedAt ? [toTask(t)] : [])) };
}

export async function restoreEvent(id: string) {
  const event = found(await ScheduleEvent.findOneAndUpdate(
    { _id: id }, { $set: { deletedAt: null } }, AFTER,
  ).lean(), 'Event');
  const detached = await ScheduleTask.find({ detachedFrom: id }).lean();
  const relinked = await Promise.all(detached.map((t) => ScheduleTask.findOneAndUpdate({ _id: t._id }, {
    $set: {
      eventId: event._id,
      date: null,
      dueDate: t.detachedDueDate ?? null,
      ...DETACHED_RESET,
      ...(t.detachedInheritedTime ? { startMin: null, endMin: null } : {}),
    },
    $inc: { revision: 1 },
  }, AFTER).lean()));
  return { event: toEvent(event), tasks: relinked.flatMap((t) => (t && !t.deletedAt ? [toTask(t)] : [])) };
}

/* ---------- Tasks ---------- */

export async function createTask({ id, ...fields }: CreateTaskBody) {
  const existing = await ScheduleTask.findById(id).lean();
  if (existing) return toTask(existing);
  await Promise.all([assertAssignees(fields.assigneeIds), assertEvent(fields.eventId)]);
  try {
    const created = await ScheduleTask.create({ _id: id, ...normalizeTask(fields) });
    return toTask(created.toObject());
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return toTask(found(await ScheduleTask.findById(id).lean(), 'Task'));
  }
}

export async function updateTask(id: string, { revision, ...fields }: UpdateTaskBody) {
  await Promise.all([assertAssignees(fields.assigneeIds), assertEvent(fields.eventId)]);
  const task = await ScheduleTask.findOneAndUpdate(
    { _id: id, ...LIVE, revision },
    { $set: { ...normalizeTask(fields), ...DETACHED_RESET, revision: revision + 1 } },
    AFTER,
  ).lean();
  if (task) return toTask(task);
  found(await ScheduleTask.exists({ _id: id, ...LIVE }), 'Task');
  throw stale('task');
}

/** Completion is idempotent and leaves `revision` alone, so it never blocks an edit in progress. */
async function setDone(filter: { _id: string; assigneeIds?: Types.ObjectId }, done: boolean, by: string) {
  const scope = { ...filter, ...LIVE };
  const changed = await ScheduleTask.findOneAndUpdate(
    { ...scope, done: !done },
    { $set: { done, completedAt: done ? new Date() : null, completedBy: done ? by : '' } },
    AFTER,
  ).lean();
  return changed ?? found(await ScheduleTask.findOne(scope).lean(), 'Task');
}

export async function setTaskDone(id: string, done: boolean) {
  return toTask(await setDone({ _id: id }, done, 'Admin'));
}

export async function deleteTask(id: string) {
  found(await ScheduleTask.findOneAndUpdate({ _id: id, ...LIVE }, { $set: { deletedAt: new Date() } }).lean(), 'Task');
}

export async function restoreTask(id: string) {
  return toTask(found(await ScheduleTask.findOneAndUpdate(
    { _id: id }, { $set: { deletedAt: null } }, AFTER,
  ).lean(), 'Task'));
}

/** Gives unassigned tasks an owner. Tasks someone else just assigned are left alone. */
export async function assignTasks(taskIds: string[], personId: string) {
  await assertAssignees([personId]);
  const assigned = await Promise.all(taskIds.map((id) => ScheduleTask.findOneAndUpdate(
    { _id: id, ...LIVE, assigneeIds: { $size: 0 } },
    { $set: { assigneeIds: [personId] }, $inc: { revision: 1 } }, AFTER,
  ).lean()));
  return { tasks: assigned.flatMap((t) => (t ? [toTask(t)] : [])) };
}

/* ---------- People ---------- */

const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Creating a person who already exists returns that person. */
export async function createPerson(rawName: string) {
  const name = cleanName(rawName);
  const nameKey = personKey(name);
  const existing = await SchedulePerson.findOne({ nameKey }).lean();
  if (existing) return toPerson(existing);
  const color = (await SchedulePerson.countDocuments()) % PERSON_COLOR_COUNT;
  try {
    return toPerson((await SchedulePerson.create({ name, nameKey, color })).toObject());
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return toPerson(found(await SchedulePerson.findOne({ nameKey }).lean(), 'Person'));
  }
}

export async function updatePerson(id: string, { name: rawName, ...details }: UpdatePersonBody) {
  const name = cleanName(rawName);
  try {
    return toPerson(found(await SchedulePerson.findByIdAndUpdate(
      id, { $set: { ...details, name, nameKey: personKey(name) } }, AFTER,
    ).lean(), 'Person'));
  } catch (err) {
    if (isDuplicateKey(err)) throw new HttpError(409, `${name} is already on the list`);
    throw err;
  }
}

export async function deletePerson(id: string) {
  const person = found(await SchedulePerson.findByIdAndDelete(id).lean(), 'Person');
  const pull = { $pull: { assigneeIds: person._id }, $inc: { revision: 1 } };
  await Promise.all([
    ScheduleTask.updateMany({ assigneeIds: person._id }, pull),
    ScheduleEvent.updateMany({ assigneeIds: person._id }, pull),
    PujaItem.updateMany({ ownerId: person._id }, { $set: { ownerId: null } }),
  ]);
}

export async function issueShareLink(id: string) {
  const shareToken = randomBytes(24).toString('base64url');
  return toPerson(found(await SchedulePerson.findByIdAndUpdate(id, { $set: { shareToken } }, AFTER).lean(), 'Person'));
}

export async function revokeShareLink(id: string) {
  return toPerson(found(await SchedulePerson.findByIdAndUpdate(id, { $set: { shareToken: null } }, AFTER).lean(), 'Person'));
}

/* ---------- Personal view ---------- */

async function personForToken(token: string) {
  const person = /^[\w-]{32}$/.test(token) ? await SchedulePerson.findOne({ shareToken: token }).lean() : null;
  if (!person) throw new HttpError(401, 'This link is no longer active');
  return person;
}

/** Only what this person needs: their tasks, events they are assigned to, and co-assignee names. */
export async function loadPersonalSchedule(token: string) {
  const person = await personForToken(token);
  const [tasks, assignedEvents, puja, contacts] = await Promise.all([
    ScheduleTask.find({ ...LIVE, assigneeIds: person._id }).sort({ createdAt: 1, _id: 1 }).lean(),
    ScheduleEvent.find(person.seesFullSchedule ? LIVE : { ...LIVE, assigneeIds: person._id }).lean(),
    PujaItem.find({ ownerId: person._id }).sort({ sortOrder: 1, _id: 1 }).lean(),
    SchedulePerson.find({ keyContact: true, _id: { $ne: person._id }, phone: { $nin: ['', null] } }).sort({ nameKey: 1 }).lean(),
  ]);
  const linkedIds = tasks.flatMap((t) => (t.eventId ? [t.eventId] : []));
  const linkedEvents = linkedIds.length ? await ScheduleEvent.find({ ...LIVE, _id: { $in: linkedIds } }).lean() : [];
  const eventsById = new Map([...assignedEvents, ...linkedEvents].map((e) => [String(e._id), e]));

  const otherIds = tasks.flatMap((t) => t.assigneeIds).filter((a) => !a.equals(person._id));
  const others = otherIds.length ? await SchedulePerson.find({ _id: { $in: otherIds } }).select('name').lean() : [];
  const names = new Map(others.map((o) => [String(o._id), o.name]));

  return {
    personId: String(person._id),
    name: person.name,
    events: assignedEvents.map((e) => ({
      id: String(e._id), title: e.title, date: e.date, startMin: e.startMin, endMin: e.endMin,
      category: e.category, location: e.location ?? '',
      mine: (e.assigneeIds ?? []).some((a) => a.equals(person._id)),
      tentative: e.tentative ?? false,
    })),
    fullSchedule: person.seesFullSchedule ?? false,
    pujaItems: puja.map((p) => ({ id: String(p._id), list: p.list, item: p.item, bag: p.bag ?? '', packed: p.packed ?? false })),
    contacts: contacts.map((c) => ({ id: String(c._id), name: c.name, role: c.role ?? '', phone: c.phone })),
    tasks: tasks.map((t) => {
      const event = t.eventId ? eventsById.get(String(t.eventId)) : undefined;
      const follows = event !== undefined && !t.dueDate;
      const inherited = follows && (t.startMin ?? null) === null;
      return {
        id: String(t._id),
        title: t.title,
        date: (follows ? event.date : t.dueDate ?? t.date) ?? null,
        startMin: inherited && event ? event.startMin : (t.startMin ?? null),
        endMin: inherited && event ? event.endMin : (t.endMin ?? null),
        location: t.location ? t.location : (follows ? event?.location ?? '' : ''),
        waitingOn: t.waitingOn ?? '',
        notes: t.notes ?? '',
        done: t.done ?? false,
        eventTitle: event?.title ?? '',
        withNames: t.assigneeIds.flatMap((a) => names.get(String(a)) ?? []),
      };
    }),
  };
}

export async function setPersonalTaskDone(token: string, taskId: string, done: boolean) {
  const person = await personForToken(token);
  const task = await setDone({ _id: taskId, assigneeIds: person._id }, done, person.name);
  return { personId: String(person._id), id: String(task._id), done: task.done };
}

export async function setPersonalPujaPacked(token: string, itemId: string, packed: boolean) {
  const person = await personForToken(token);
  const item = found(await PujaItem.findOneAndUpdate({ _id: itemId, ownerId: person._id }, { $set: { packed } }, AFTER).lean(), 'Item');
  return { personId: String(person._id), id: String(item._id), packed: item.packed };
}

/* ---------- Puja ---------- */

export async function createPujaItem(body: CreatePujaBody) {
  if (body.ownerId) await assertAssignees([body.ownerId]);
  const last = await PujaItem.findOne().sort({ sortOrder: -1 }).lean();
  return toPuja((await PujaItem.create({ ...body, sortOrder: (last?.sortOrder ?? -1) + 1 })).toObject());
}

export async function updatePujaItem(id: string, change: UpdatePujaBody) {
  if (change.ownerId) await assertAssignees([change.ownerId]);
  return toPuja(found(await PujaItem.findByIdAndUpdate(id, { $set: change }, AFTER).lean(), 'Item'));
}

/** Assigns every item on a list that nobody is bringing yet. */
export async function assignPujaList(list: string, ownerId: string) {
  await assertAssignees([ownerId]);
  await PujaItem.updateMany({ list, ownerId: null }, { $set: { ownerId } });
  return { items: (await PujaItem.find({ list }).sort({ sortOrder: 1, _id: 1 }).lean()).map(toPuja) };
}

/** Puts every item on a list that has no bag yet into one. */
export async function bagPujaList(list: string, bag: string) {
  await PujaItem.updateMany({ list, bag: { $in: ['', null] } }, { $set: { bag } });
  return { items: (await PujaItem.find({ list }).sort({ sortOrder: 1, _id: 1 }).lean()).map(toPuja) };
}

export async function deletePujaItem(id: string) {
  found(await PujaItem.findByIdAndDelete(id).lean(), 'Item');
}
