import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import ScheduleEvent from '../models/ScheduleEvent.js';
import SchedulePerson from '../models/SchedulePerson.js';
import ScheduleTask from '../models/ScheduleTask.js';
import PujaItem from '../models/PujaItem.js';
import ScheduleSeedMarker from '../models/ScheduleSeedMarker.js';
import { PEOPLE_SEED, PUJA_SEED, SCHEDULE_SEED, TASK_SEED } from '../data/scheduleSeed.js';
import { PERSON_COLOR_COUNT, personKey } from './domain.js';

// v1 seeded events + puja only. v2 adds people, tasks, and event enrichment.
// v3 keeps those IDs, fills follow-ups and packing bags, and leaves edited rows alone.
// IDs still derive from the v1 key and each row's seedIndex.
const SEED_KEY = 'schedule-v1';
const SEED_MARKER = 'schedule-v3';

/** Stable IDs make concurrent or interrupted seed runs idempotent. */
export function seedId(kind: string, index: number): Types.ObjectId {
  return new Types.ObjectId(createHash('sha1').update(`${SEED_KEY}:${kind}:${index}`).digest('hex').slice(0, 24));
}

export function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

async function ignoreDuplicates(run: () => Promise<unknown>): Promise<void> {
  try { await run(); } catch (err) { if (!isDuplicateKey(err)) throw err; }
}

function withoutSeedMeta<T extends { key: string; seedIndex: number }>(row: T): Omit<T, 'key' | 'seedIndex'> {
  const { key, seedIndex, ...fields } = row;
  void key;
  void seedIndex;
  return fields;
}

const blankText = (field: string) => ({ $or: [{ [field]: '' }, { [field]: null }, { [field]: { $exists: false } }] });
const blankAssignees = { $or: [{ assigneeIds: { $size: 0 } }, { assigneeIds: null }, { assigneeIds: { $exists: false } }] };

async function runSeed(): Promise<void> {
  if (await ScheduleSeedMarker.exists({ _id: SEED_MARKER })) return;

  // People first. Ignore nameKey collisions with hand-added people; the
  // lookup below resolves keys to whichever ID actually exists.
  await ignoreDuplicates(() => SchedulePerson.bulkWrite(
    PEOPLE_SEED.map((person) => {
      const fields = withoutSeedMeta(person);
      return { updateOne: {
        filter: { _id: seedId('person', person.seedIndex) },
        update: { $setOnInsert: { ...fields, nameKey: personKey(person.name), color: person.seedIndex % PERSON_COLOR_COUNT, shareToken: null } },
        upsert: true,
      } };
    }), { ordered: false },
  ));
  const people = await SchedulePerson.find(
    { nameKey: { $in: PEOPLE_SEED.map((p) => personKey(p.name)) } }, { _id: 1, nameKey: 1 },
  ).lean();
  const personIdByKey = new Map<string, Types.ObjectId>();
  for (const person of PEOPLE_SEED) {
    const found = people.find((p) => p.nameKey === personKey(person.name));
    if (found) personIdByKey.set(person.key, found._id);
  }
  const assignees = (keys: string[]): Types.ObjectId[] => keys.flatMap((k) => personIdByKey.get(k) ?? []);

  // If non-seed events exist, don't insert a second copy of the schedule;
  // tasks still resolve to those events by date + start + title below.
  const eventIds = SCHEDULE_SEED.map((event) => seedId('event', event.seedIndex));
  const legacyEvents = await ScheduleEvent.exists({ _id: { $nin: eventIds } });
  if (!legacyEvents) {
    await ignoreDuplicates(() => ScheduleEvent.bulkWrite(
      SCHEDULE_SEED.map((event) => {
        const { assigneeKeys, ...fields } = withoutSeedMeta(event);
        return { updateOne: {
          filter: { _id: seedId('event', event.seedIndex) },
          update: { $setOnInsert: { ...fields, assigneeIds: assignees(assigneeKeys) } },
          upsert: true,
        } };
      }), { ordered: false },
    ));
  }
  // Fill only blanks so a schedule that was already edited stays edited.
  await ignoreDuplicates(() => ScheduleEvent.bulkWrite(
    SCHEDULE_SEED.flatMap((event) => {
      const id = seedId('event', event.seedIndex);
      return [
        { updateOne: { filter: { _id: id, ...blankText('location') },
          update: { $set: { location: event.location } } } },
        { updateOne: { filter: { _id: id, ...blankText('notes') },
          update: { $set: { notes: event.notes } } } },
        { updateOne: { filter: { _id: id, ...blankAssignees },
          update: { $set: { assigneeIds: assignees(event.assigneeKeys) } } } },
        { updateOne: { filter: { _id: id, notes: event.notes },
          update: { $set: { tentative: event.tentative } } } },
      ];
    }), { ordered: false },
  ));

  const storedEvents = await ScheduleEvent.find({}, { _id: 1, date: 1, startMin: 1, title: 1 }).lean();
  const eventIdByKey = new Map<string, Types.ObjectId>();
  for (const event of SCHEDULE_SEED) {
    const found = storedEvents.find((e) => e._id.equals(seedId('event', event.seedIndex)))
      ?? storedEvents.find((e) => e.date === event.date && e.startMin === event.startMin && e.title === event.title);
    if (found) eventIdByKey.set(event.key, found._id);
  }

  await ignoreDuplicates(() => ScheduleTask.bulkWrite(
    TASK_SEED.map((task) => {
      const { assigneeKeys, eventKey, ...fields } = withoutSeedMeta(task);
      const eventId = eventKey ? eventIdByKey.get(eventKey) ?? null : null;
      return { updateOne: {
        filter: { _id: seedId('task', task.seedIndex) },
        update: { $setOnInsert: { ...fields, date: eventId ? null : fields.date, assigneeIds: assignees(assigneeKeys), eventId } },
        upsert: true,
      } };
    }), { ordered: false },
  ));
  await ignoreDuplicates(() => ScheduleTask.bulkWrite(
    TASK_SEED.flatMap((task) => (task.waitingOn
      ? [{ updateOne: {
        filter: { _id: seedId('task', task.seedIndex), notes: task.notes, ...blankText('waitingOn') },
        update: { $set: { waitingOn: task.waitingOn, followUpDate: task.followUpDate } },
      } }]
      : [])), { ordered: false },
  ));

  await ignoreDuplicates(() => PujaItem.bulkWrite(
    PUJA_SEED.map((item, i) => {
      const { seedIndex, ownerKey, ...fields } = item;
      return { updateOne: {
        filter: { _id: seedId('puja', seedIndex) },
        update: { $setOnInsert: { ...fields, sortOrder: i, ownerId: ownerKey ? personIdByKey.get(ownerKey) ?? null : null } },
        upsert: true,
      } };
    }), { ordered: false },
  ));
  await ignoreDuplicates(() => PujaItem.bulkWrite(
    PUJA_SEED.flatMap((item, i) => {
      const id = seedId('puja', item.seedIndex);
      const ownerId = item.ownerKey ? personIdByKey.get(item.ownerKey) : undefined;
      return [
        { updateOne: { filter: { _id: id, item: item.item }, update: { $set: { sortOrder: i } } } },
        ...(ownerId ? [{ updateOne: { filter: { _id: id, ownerId: null }, update: { $set: { ownerId } } } }] : []),
        ...(item.bag ? [{ updateOne: { filter: { _id: id, ...blankText('bag') }, update: { $set: { bag: item.bag } } } }] : []),
      ];
    }), { ordered: false },
  ));

  await ignoreDuplicates(() => ScheduleSeedMarker.bulkWrite(
    [SEED_KEY, 'schedule-v2', SEED_MARKER].map((id) => ({
      updateOne: { filter: { _id: id }, update: { $setOnInsert: { _id: id } }, upsert: true },
    })), { ordered: false },
  ));
}

let pending: Promise<void> | null = null;
export function ensureScheduleSeeded(): Promise<void> {
  pending ??= runSeed().catch((err: unknown) => { pending = null; throw err; });
  return pending;
}
