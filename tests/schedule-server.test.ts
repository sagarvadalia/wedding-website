import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PUJA_SEED, SCHEDULE_SEED } from '../server/src/data/scheduleSeed';
import { MAX_MINUTE, eventTimingError, isValidDate, normalizeTask, normalizeTiming, shiftTiming, taskTimingError } from '../server/src/schedule/domain';
import { seedId } from '../server/src/schedule/seed';
import { createPujaSchema, createTaskSchema, moveSchemaBody, updateEventSchema, updatePersonSchema, updatePujaSchema } from '../server/src/schemas/schedule';

const id = 'a'.repeat(24);
const event = { revision: 0, date: '2027-04-03', startMin: 600, endMin: 660, title: 'Haldi', category: 'Ritual', location: '', notes: '', assigneeIds: [] };
const task = { id, title: 'Gift bags', assigneeIds: [], eventId: null, date: null, startMin: null, endMin: null, location: '', notes: '' };

test('every seeded event is valid and seed ids are stable and unique', () => {
  for (const e of SCHEDULE_SEED) {
    assert.ok(isValidDate(e.date));
    assert.equal(eventTimingError(e.startMin, e.endMin), null, e.title);
  }
  const ids = [...SCHEDULE_SEED.map((_, i) => seedId('event', i)), ...PUJA_SEED.map((_, i) => seedId('puja', i))].map(String);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(String(seedId('event', 3)), String(seedId('event', 3)));
});

test('dates must be real calendar days', () => {
  assert.ok(isValidDate('2027-04-01'));
  assert.ok(!isValidDate('2027-02-30'));
  assert.ok(!isValidDate('2030-99-99'));
});

test('updates reject an end before the start', () => {
  assert.ok(updateEventSchema.safeParse(event).success);
  assert.ok(!updateEventSchema.safeParse({ ...event, endMin: 500 }).success);
  assert.ok(!updateEventSchema.safeParse({ ...event, endMin: MAX_MINUTE + 1 }).success);
});

test('task timing rules', () => {
  assert.equal(taskTimingError(task), null);
  assert.ok(taskTimingError({ ...task, startMin: 600 }));
  assert.ok(taskTimingError({ ...task, date: '2027-04-01', endMin: 600 }));
  assert.equal(taskTimingError({ ...task, eventId: id, startMin: 600 }), null);
  assert.equal(normalizeTiming({ ...task, eventId: id, date: '2027-04-01' }).date, null);
});

test('duplicate assignees collapse', () => {
  assert.deepEqual(createTaskSchema.parse({ ...task, assigneeIds: [id, id] }).assigneeIds, [id]);
});

test('shifting keeps duration inside bounds', () => {
  assert.deepEqual(shiftTiming(600, 630, 15), { startMin: 615, endMin: 645 });
  assert.deepEqual(shiftTiming(10, 40, -30), { startMin: 0, endMin: 30 });
  assert.deepEqual(shiftTiming(1700, 1790, 60), { startMin: 1710, endMin: 1800 });
  assert.deepEqual(shiftTiming(600, null, -15), { startMin: 585, endMin: null });
});

test('new fields are optional and validated', () => {
  assert.equal(updateEventSchema.parse(event).tentative, false);
  assert.ok(updatePersonSchema.safeParse({ name: 'A', phone: '+52 (998) 555-0100' }).success);
  assert.ok(!updatePersonSchema.safeParse({ name: 'A', phone: 'call me' }).success);
  assert.ok(updatePujaSchema.safeParse({ ownerId: null }).success);
  assert.ok(!moveSchemaBody.safeParse({ events: [{ id, revision: 0, startMin: 1, endMin: null }], tasks: [] }).success);
});

test('due dates, follow-ups and custom packing lists', () => {
  const t = createTaskSchema.parse({ ...task, dueDate: '2027-02-01', waitingOn: '', followUpDate: '2027-01-20' });
  assert.deepEqual([normalizeTask(t).dueDate, normalizeTask(t).followUpDate], [null, null]);
  assert.equal(normalizeTask({ ...t, eventId: id }).dueDate, '2027-02-01');
  assert.ok(taskTimingError({ ...task, eventId: id, dueDate: '2027-02-01', startMin: 1500 }));
  assert.equal(createPujaSchema.parse({ list: ' Welcome   bags ', item: 'Magnets' }).list, 'Welcome bags');
});
