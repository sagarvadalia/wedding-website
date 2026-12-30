import { createHash } from 'node:crypto';
import * as Sentry from '@sentry/node';
import { Types } from 'mongoose';
import ScheduleEvent from '../models/ScheduleEvent.js';
import SchedulePerson from '../models/SchedulePerson.js';
import ScheduleTask from '../models/ScheduleTask.js';
import PujaItem from '../models/PujaItem.js';
import ScheduleSeedMarker from '../models/ScheduleSeedMarker.js';
import { PEOPLE_SEED, PUJA_SEED, SCHEDULE_SEED, TASK_SEED } from '../data/scheduleSeed.js';
import { PERSON_COLOR_COUNT, personKey } from './domain.js';
import { loggers } from '../utils/logger.js';

const log = loggers.app;

// v1 seeded events + puja only. v2 adds people, tasks, and event enrichment.
// v3 keeps those IDs, fills follow-ups and packing bags, and leaves edited rows alone.
// IDs still derive from the v1 key and each row's seedIndex.
const SEED_KEY = 'schedule-v1';
const SEED_MARKER = 'schedule-v3';

export interface ScheduleSeedReport {
  skipped: boolean;
  marker: string;
  legacyEvents: boolean;
  people: number;
  events: number;
  tasks: number;
  packing: number;
  unresolvedPeople: number;
  unresolvedTasks: number;
}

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

function seedStep<T>(name: string, collection: string, operation: string, run: () => Promise<T>): Promise<T> {
  return Sentry.startSpan({
    name,
    op: 'db.seed',
    attributes: {
      'schedule.seed.marker': SEED_MARKER,
      'db.system.name': 'mongodb',
      'db.collection.name': collection,
      'db.operation.name': operation,
    },
  }, run);
}

async function storedCounts(): Promise<Pick<ScheduleSeedReport, 'people' | 'events' | 'tasks' | 'packing'>> {
  const [people, events, tasks, packing] = await Promise.all([
    SchedulePerson.countDocuments({ _id: { $in: PEOPLE_SEED.map((person) => seedId('person', person.seedIndex)) } }),
    ScheduleEvent.countDocuments({ _id: { $in: SCHEDULE_SEED.map((event) => seedId('event', event.seedIndex)) } }),
    ScheduleTask.countDocuments({ _id: { $in: TASK_SEED.map((task) => seedId('task', task.seedIndex)) } }),
    PujaItem.countDocuments({ _id: { $in: PUJA_SEED.map((item) => seedId('puja', item.seedIndex)) } }),
  ]);
  return { people, events, tasks, packing };
}

function skippedReport(): ScheduleSeedReport {
  return {
    skipped: true, marker: SEED_MARKER, legacyEvents: false,
    people: 0, events: 0, tasks: 0, packing: 0, unresolvedPeople: 0, unresolvedTasks: 0,
  };
}

async function runSeed(): Promise<ScheduleSeedReport> {
  return Sentry.startSpan({
    name: 'schedule.seed',
    op: 'db.seed',
    attributes: { 'schedule.seed.marker': SEED_MARKER },
  }, async (span) => {
    let step = 'marker';
    try {
      const alreadySeeded = await seedStep(
        'schedule.seed.marker',
        'scheduleseedmarkers',
        'find',
        () => ScheduleSeedMarker.exists({ _id: SEED_MARKER }),
      );
      if (alreadySeeded) {
        const report = skippedReport();
        span.setAttributes({ 'schedule.seed.skipped': true });
        span.setStatus({ code: 1, message: 'ok' });
        log.debug({ seed: report }, 'Schedule seed skipped');
        return report;
      }

      // People first. Ignore nameKey collisions with hand-added people; the
      // lookup below resolves keys to whichever ID actually exists.
      step = 'people';
      await seedStep('schedule.seed.people', 'schedulepeople', 'bulkWrite', () => ignoreDuplicates(() => SchedulePerson.bulkWrite(
        PEOPLE_SEED.map((person) => {
          const fields = withoutSeedMeta(person);
          return { updateOne: {
            filter: { _id: seedId('person', person.seedIndex) },
            update: { $setOnInsert: { ...fields, nameKey: personKey(person.name), color: person.seedIndex % PERSON_COLOR_COUNT, shareToken: null } },
            upsert: true,
          } };
        }), { ordered: false },
      )));
      const people = await seedStep('schedule.seed.people.lookup', 'schedulepeople', 'find', () => SchedulePerson.find(
        { nameKey: { $in: PEOPLE_SEED.map((p) => personKey(p.name)) } }, { _id: 1, nameKey: 1 },
      ).lean());
      const personIdByKey = new Map<string, Types.ObjectId>();
      for (const person of PEOPLE_SEED) {
        const found = people.find((p) => p.nameKey === personKey(person.name));
        if (found) personIdByKey.set(person.key, found._id);
      }
      const assignees = (keys: string[]): Types.ObjectId[] => keys.flatMap((k) => personIdByKey.get(k) ?? []);
      const unresolvedPeople = PEOPLE_SEED.length - personIdByKey.size;

      // If non-seed events exist, don't insert a second copy of the schedule;
      // tasks still resolve to those events by date + start + title below.
      step = 'events';
      const eventIds = SCHEDULE_SEED.map((event) => seedId('event', event.seedIndex));
      const legacyEvents = Boolean(await seedStep(
        'schedule.seed.events.legacy',
        'scheduleevents',
        'find',
        () => ScheduleEvent.exists({ _id: { $nin: eventIds } }),
      ));
      if (!legacyEvents) {
        await seedStep('schedule.seed.events', 'scheduleevents', 'bulkWrite', () => ignoreDuplicates(() => ScheduleEvent.bulkWrite(
          SCHEDULE_SEED.map((event) => {
            const { assigneeKeys, ...fields } = withoutSeedMeta(event);
            return { updateOne: {
              filter: { _id: seedId('event', event.seedIndex) },
              update: { $setOnInsert: { ...fields, assigneeIds: assignees(assigneeKeys) } },
              upsert: true,
            } };
          }), { ordered: false },
        )));
      }
      // Fill only blanks so a schedule that was already edited stays edited.
      await seedStep('schedule.seed.events.enrich', 'scheduleevents', 'bulkWrite', () => ignoreDuplicates(() => ScheduleEvent.bulkWrite(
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
      )));

      step = 'tasks';
      const storedEvents = await seedStep('schedule.seed.events.lookup', 'scheduleevents', 'find', () => ScheduleEvent.find(
        {}, { _id: 1, date: 1, startMin: 1, title: 1 },
      ).lean());
      const eventIdByKey = new Map<string, Types.ObjectId>();
      for (const event of SCHEDULE_SEED) {
        const found = storedEvents.find((e) => e._id.equals(seedId('event', event.seedIndex)))
          ?? storedEvents.find((e) => e.date === event.date && e.startMin === event.startMin && e.title === event.title);
        if (found) eventIdByKey.set(event.key, found._id);
      }

      await seedStep('schedule.seed.tasks', 'scheduletasks', 'bulkWrite', () => ignoreDuplicates(() => ScheduleTask.bulkWrite(
        TASK_SEED.map((task) => {
          const { assigneeKeys, eventKey, ...fields } = withoutSeedMeta(task);
          const eventId = eventKey ? eventIdByKey.get(eventKey) ?? null : null;
          return { updateOne: {
            filter: { _id: seedId('task', task.seedIndex) },
            update: { $setOnInsert: { ...fields, date: eventId ? null : fields.date, assigneeIds: assignees(assigneeKeys), eventId } },
            upsert: true,
          } };
        }), { ordered: false },
      )));
      await seedStep('schedule.seed.tasks.follow-up', 'scheduletasks', 'bulkWrite', () => ignoreDuplicates(() => ScheduleTask.bulkWrite(
        TASK_SEED.flatMap((task) => (task.waitingOn
          ? [{ updateOne: {
            filter: { _id: seedId('task', task.seedIndex), notes: task.notes, ...blankText('waitingOn') },
            update: { $set: { waitingOn: task.waitingOn, followUpDate: task.followUpDate } },
          } }]
          : [])), { ordered: false },
      )));
      const unresolvedTasks = TASK_SEED.filter((task) => task.eventKey && !eventIdByKey.has(task.eventKey)).length;

      step = 'packing';
      await seedStep('schedule.seed.packing', 'pujaitems', 'bulkWrite', () => ignoreDuplicates(() => PujaItem.bulkWrite(
        PUJA_SEED.map((item, i) => {
          const { seedIndex, ownerKey, ...fields } = item;
          return { updateOne: {
            filter: { _id: seedId('puja', seedIndex) },
            update: { $setOnInsert: { ...fields, sortOrder: i, ownerId: ownerKey ? personIdByKey.get(ownerKey) ?? null : null } },
            upsert: true,
          } };
        }), { ordered: false },
      )));
      await seedStep('schedule.seed.packing.enrich', 'pujaitems', 'bulkWrite', () => ignoreDuplicates(() => PujaItem.bulkWrite(
        PUJA_SEED.flatMap((item, i) => {
          const id = seedId('puja', item.seedIndex);
          const ownerId = item.ownerKey ? personIdByKey.get(item.ownerKey) : undefined;
          return [
            { updateOne: { filter: { _id: id, item: item.item }, update: { $set: { sortOrder: i } } } },
            ...(ownerId ? [{ updateOne: { filter: { _id: id, ownerId: null }, update: { $set: { ownerId } } } }] : []),
            ...(item.bag ? [{ updateOne: { filter: { _id: id, ...blankText('bag') }, update: { $set: { bag: item.bag } } } }] : []),
          ];
        }), { ordered: false },
      )));

      step = 'marker.write';
      await seedStep('schedule.seed.marker.write', 'scheduleseedmarkers', 'bulkWrite', () => ignoreDuplicates(() => ScheduleSeedMarker.bulkWrite(
        [SEED_KEY, 'schedule-v2', SEED_MARKER].map((id) => ({
          updateOne: { filter: { _id: id }, update: { $setOnInsert: { _id: id } }, upsert: true },
        })), { ordered: false },
      )));

      step = 'verify';
      const counts = await seedStep('schedule.seed.verify', 'schedule', 'count', storedCounts);
      const report: ScheduleSeedReport = {
        skipped: false,
        marker: SEED_MARKER,
        legacyEvents,
        ...counts,
        unresolvedPeople,
        unresolvedTasks,
      };
      span.setAttributes({
        'schedule.seed.skipped': false,
        'schedule.seed.legacy_events': legacyEvents,
        'schedule.seed.people': counts.people,
        'schedule.seed.events': counts.events,
        'schedule.seed.tasks': counts.tasks,
        'schedule.seed.packing': counts.packing,
        'schedule.seed.unresolved_people': unresolvedPeople,
        'schedule.seed.unresolved_tasks': unresolvedTasks,
      });
      const incomplete = unresolvedPeople > 0 || unresolvedTasks > 0
        || counts.tasks < TASK_SEED.length
        || counts.packing < PUJA_SEED.length
        || (!legacyEvents && counts.events < SCHEDULE_SEED.length);
      if (incomplete) {
        span.setStatus({ code: 2, message: 'failed_precondition' });
        log.warn({ seed: report }, 'Schedule seed finished with missing rows');
      } else {
        span.setStatus({ code: 1, message: 'ok' });
        log.info({ seed: report }, 'Schedule seed completed');
      }
      return report;
    } catch (err) {
      span.setStatus({ code: 2, message: 'internal_error' });
      span.setAttribute('schedule.seed.step', step);
      Sentry.getCurrentScope().setContext('schedule_seed', { marker: SEED_MARKER, step });
      log.error({ err, seed_marker: SEED_MARKER, step }, 'Schedule seed failed');
      throw err;
    }
  });
}

let pending: Promise<ScheduleSeedReport> | null = null;
export function ensureScheduleSeeded(): Promise<ScheduleSeedReport> {
  if (pending) return pending;
  pending = runSeed().then(
    (report) => {
      pending = null;
      return report;
    },
    (err: unknown) => {
      pending = null;
      throw err;
    },
  );
  return pending;
}
