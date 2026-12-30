import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import ScheduleEvent from '../models/ScheduleEvent.js';
import PujaItem from '../models/PujaItem.js';
import ScheduleSeedMarker from '../models/ScheduleSeedMarker.js';
import { PUJA_SEED, SCHEDULE_SEED } from '../data/scheduleSeed.js';

const SEED_KEY = 'schedule-v1';

/** Stable IDs make concurrent or interrupted seed runs idempotent. */
export function seedId(kind: string, index: number): Types.ObjectId {
  return new Types.ObjectId(createHash('sha1').update(`${SEED_KEY}:${kind}:${index}`).digest('hex').slice(0, 24));
}

export function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

async function ignoreDuplicates(run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
  }
}

async function runSeed(): Promise<void> {
  if (await ScheduleSeedMarker.exists({ _id: SEED_KEY })) return;

  // Leave data alone if it was seeded before markers existed.
  const eventIds = SCHEDULE_SEED.map((_, i) => seedId('event', i));
  const pujaIds = PUJA_SEED.map((_, i) => seedId('puja', i));
  const legacy = (await ScheduleEvent.exists({ _id: { $nin: eventIds } }))
    ?? (await PujaItem.exists({ _id: { $nin: pujaIds } }));

  if (!legacy) {
    await ignoreDuplicates(() => ScheduleEvent.bulkWrite(
      SCHEDULE_SEED.map((event, i) => ({
        updateOne: { filter: { _id: seedId('event', i) }, update: { $setOnInsert: event }, upsert: true },
      })),
      { ordered: false },
    ));
    await ignoreDuplicates(() => PujaItem.bulkWrite(
      PUJA_SEED.map((item, i) => ({
        updateOne: {
          filter: { _id: seedId('puja', i) },
          update: { $setOnInsert: { ...item, sortOrder: i } },
          upsert: true,
        },
      })),
      { ordered: false },
    ));
  }

  await ignoreDuplicates(() => ScheduleSeedMarker.updateOne(
    { _id: SEED_KEY }, { $setOnInsert: { _id: SEED_KEY } }, { upsert: true },
  ));
}

let pending: Promise<void> | null = null;

export function ensureScheduleSeeded(): Promise<void> {
  pending ??= runSeed().catch((err: unknown) => {
    pending = null;
    throw err;
  });
  return pending;
}
