import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crossings, describeFit, liveStatus, markersFor, rowMinute, rowWindow, shortTitle, timingBoundaries, timingsFor, timingsTouching, windowAt, withMarkers } from '../client/src/features/schedule/auspicious';
import { dayText, itineraryText, nudgeText, toCsv } from '../client/src/features/schedule/export';
import { NO_FILTERS, buildAgenda, buildGrid, emptyEvent, emptyTask, findConflicts, indexById, resolveAll } from '../client/src/features/schedule/model';
import { dayHighlights, findRuns, groupByBag, needsFollowUp, nudgeList, packingLists, isLate, liveView, planShift, toMoveSet, whatsappUrl } from '../client/src/features/schedule/planning';
import { parseList, parseQuickAdd } from '../client/src/features/schedule/quickAdd';
import { createScheduleStore, type ScheduleApi } from '../client/src/features/schedule/store';
import { formatRange, moveStart, resolveEnd, venueNow } from '../client/src/features/schedule/time';
import type { EventFields, Person, ScheduleData, ScheduleEvent, ScheduleTask, TaskFields } from '../client/src/features/schedule/types';

const D = '2027-04-03';
const blank = { role: '', phone: '', keyContact: false, seesFullSchedule: false };
const grace: Person = { ...blank, id: 'g', name: 'Grace', color: 0, shareToken: null };
const binal: Person = { ...blank, id: 'b', name: 'Binal Shah', color: 1, shareToken: null };
const people = indexById([grace, binal]);
const ev = (id: string, f: Partial<EventFields> = {}): ScheduleEvent => ({ ...emptyEvent(D, { title: id, ...f }), id, revision: 0 });
const tk = (id: string, f: Partial<TaskFields> = {}, done = false): ScheduleTask => ({ ...emptyTask({ title: id, ...f }), id, done, completedBy: '', revision: 0 });
const data = (events: ScheduleEvent[], tasks: ScheduleTask[]): ScheduleData => ({ events, tasks, people: [grace, binal], pujaItems: [] });

test('end times roll past midnight only into the early morning', () => {
  assert.equal(resolveEnd(1200, 0), 1440);
  assert.equal(resolveEnd(1320, 120), 1560);
  assert.equal(resolveEnd(600, 540), 540);
  assert.equal(moveStart(600, 690, 700), 790);
  assert.equal(formatRange(600, 690), '10–11:30 AM');
  assert.equal(formatRange(660, 780), '11 AM–1 PM');
  assert.equal(formatRange(360, 1560), '6 AM–2 AM');
  assert.deepEqual(venueNow(new Date('2027-04-04T03:00:00Z')), { date: D, min: 1320 });
});

test('linked tasks follow their event', () => {
  const [r] = resolveAll(data([ev('e', { location: 'Beach' })], [tk('t', { eventId: 'e' })]));
  assert.deepEqual([r.date, r.startMin, r.endMin, r.location], [D, 600, 660, 'Beach']);
});

test('conflicts are per person and ignore related or finished work', () => {
  const d = data(
    [ev('e', { assigneeIds: ['g'] })],
    [
      tk('inside', { eventId: 'e', assigneeIds: ['g'] }),
      tk('clash', { date: D, startMin: 630, endMin: 700, assigneeIds: ['g'] }),
      tk('other', { date: D, startMin: 600, endMin: 660, assigneeIds: ['b'] }),
      tk('finished', { date: D, startMin: 600, endMin: 660, assigneeIds: ['g'] }, true),
      tk('reminder', { date: D, startMin: 610, assigneeIds: ['g'] }),
      tk('after', { date: D, startMin: 700, endMin: 760, assigneeIds: ['g'] }),
    ],
  );
  const c = findConflicts(d.events, resolveAll(d));
  assert.deepEqual([...c.keys()].sort(), ['clash', 'e', 'inside']);
});

test('conflicts cross midnight', () => {
  const events = [ev('late', { startMin: 1380, endMin: 1560, assigneeIds: ['g'] }), ev('early', { date: '2027-04-04', startMin: 60, endMin: 120, assigneeIds: ['g'] })];
  assert.equal(findConflicts(events, []).size, 2);
});

test('agenda nests linked tasks and keeps the parent as context when filtering', () => {
  const d = data([ev('e')], [
    tk('in', { eventId: 'e', assigneeIds: ['b'] }),
    tk('prep', { eventId: 'e', startMin: 540, assigneeIds: ['b'] }),
    tk('any', { date: D }),
  ]);
  const all = buildAgenda(D, d.events, resolveAll(d), NO_FILTERS, people);
  assert.equal(all.anytime.length, 1);
  assert.deepEqual(all.periods[0].slots.map((s) => s.startMin), [540, 600]);
  assert.equal(all.periods[0].slots[1].events[0].tasks.length, 1);

  const later = data([ev('e')], [tk('mid', { date: D, startMin: 630 })]);
  const aligned = buildAgenda(D, later.events, resolveAll(later), NO_FILTERS, people, true);
  assert.equal(aligned.periods[0].slots.length, 1);
  assert.equal(aligned.periods[0].slots[0].tasks.length, 1);

  const mine = buildAgenda(D, d.events, resolveAll(d), { ...NO_FILTERS, personIds: ['b'] }, people);
  assert.equal(mine.anytime.length, 0);
  assert.ok(mine.periods[0].slots[1].events[0].contextOnly);
});

test('grid only shows people with something that day', () => {
  const d = data([ev('e')], [tk('t', { date: D, startMin: 615, assigneeIds: ['g'] })]);
  const grid = buildGrid(D, ['g', 'b'], d.events, resolveAll(d));
  assert.deepEqual(grid.columns, ['g']);
  assert.equal(grid.rows[0].hour, 600);
  assert.equal(grid.rows[0].shared.length, 1);
});

test('quick add understands people, times and dates', () => {
  const p = (s: string) => parseQuickAdd(s, [grace, binal], D);
  assert.deepEqual(p('Grace create welcome gift bags at 8 pm on April 1'), { title: 'Create welcome gift bags', assigneeIds: ['g'], date: '2027-04-01', startMin: 1200, endMin: null });
  assert.deepEqual(p('Grace and Binal: help with dance rehearsal').assigneeIds, ['g', 'b']);
  assert.equal(p('help with dance rehearsal @binal').title, 'Help with dance rehearsal');
  const range = p('Set up 11-1pm');
  assert.deepEqual([range.startMin, range.endMin], [660, 780]);
  for (const plain of ['Buy 10 candles', 'Decorate 3 tables', 'Pack 2-3 bags', 'Graceful exit']) {
    assert.deepEqual(p(plain), { title: plain, assigneeIds: [], date: null, startMin: null, endMin: null });
  }
});

test('exports', () => {
  const d = data([], [tk('=cmd', { date: D, startMin: 600, assigneeIds: ['g'] }), tk('finished', { assigneeIds: ['g'] }, true)]);
  assert.ok(toCsv(d).includes(`"'=cmd"`));
  const text = itineraryText(grace, d, 'https://x');
  assert.ok(text.includes('10 AM: =cmd') && text.includes('https://x') && !text.includes('finished'));
});

function fakeApi(initial: ScheduleData, overrides: Partial<ScheduleApi>): ScheduleApi {
  const no = () => Promise.reject(new Error('unexpected call'));
  return {
    load: async () => initial,
    createEvent: no, updateEvent: no, deleteEvent: no, restoreEvent: no,
    createTask: no, updateTask: no, setDone: no, deleteTask: no, restoreTask: no,
    createPerson: no, updatePerson: no, move: no, assign: no, assignPuja: no, deletePerson: no, issueLink: no, revokeLink: no,
    createPuja: no, loadDeleted: no, bagPuja: no, updatePuja: no, deletePuja: no,
    ...overrides,
  };
}
const errors = { message: (_: unknown, f: string) => f, status: () => null };
const flush = () => new Promise((r) => setTimeout(r, 5));

test('failed toggle rolls back and reports', async () => {
  const store = createScheduleStore(fakeApi(data([], [tk('t')]), { setDone: async () => { throw new Error('no'); } }), errors);
  await store.refresh();
  store.toggleTask('t');
  assert.equal(store.getState().data?.tasks[0].done, true);
  await flush();
  assert.equal(store.getState().data?.tasks[0].done, false);
  assert.equal(store.getState().toast?.kind, 'error');
});

test('rapid nudges are applied in order with fresh revisions', async () => {
  let server = ev('e');
  const store = createScheduleStore(fakeApi(data([server], []), {
    updateEvent: async (_id, revision, f) => {
      assert.equal(revision, server.revision);
      server = { ...server, ...f, revision: revision + 1 };
      return { event: server, tasks: [] };
    },
  }), errors);
  await store.refresh();
  store.nudgeEvent('e', 15);
  store.nudgeEvent('e', 15);
  store.nudgeEvent('e', 15);
  assert.equal(store.getState().data?.events[0].startMin, 645);
  await flush();
  assert.equal(server.startMin, 645);
  assert.equal(store.getState().data?.events[0].revision, 3);
  assert.equal(store.getState().saving, 0);
});

test('a refresh that started before a write is discarded', async () => {
  const initial = data([], [tk('t')]);
  let release: (d: ScheduleData) => void = () => undefined;
  let calls = 0;
  const store = createScheduleStore(fakeApi(initial, {
    load: () => (calls++ === 0 ? Promise.resolve(initial) : new Promise((r) => { release = r; })),
    setDone: async () => tk('t', {}, true),
  }), errors);
  await store.refresh();
  const pending = store.refresh(true);
  store.toggleTask('t');
  await flush();
  release(initial);
  await pending;
  assert.equal(store.getState().data?.tasks[0].done, true);
});

test('auspicious timings are half-open windows', () => {
  assert.equal(windowAt(D, 494), undefined);
  assert.equal(windowAt(D, 495)?.name, 'Shubh');
  assert.equal(windowAt(D, 587)?.name, 'Rog');
  assert.equal(windowAt(D, 679), undefined);
  assert.equal(windowAt(D, 1200), undefined);
  assert.deepEqual(timingsTouching(D, 480, 495), []);
  assert.deepEqual(timingsTouching('2027-04-01', 0, 1440), []);
  assert.equal(timingsFor(null).length, 0);
});

test('timing markers weave into the agenda', () => {
  const markers = markersFor(D);
  assert.deepEqual(markers.map((m) => `${m.kind} ${m.timing.name}`), ['start Shubh', 'start Rog', 'end Rog', 'start Amrit', 'end Amrit', 'start Labh']);
  const agenda = buildAgenda(D, [ev('a', { startMin: 480, endMin: 540 }), ev('b', { startMin: 495 })], resolveAll(data([], [tk('t', { date: D, startMin: 500 })])), NO_FILTERS, people, true, timingBoundaries(D));
  const sections = withMarkers(agenda.periods, markers);
  assert.deepEqual(sections.map((s) => s.key), ['morning', 'afternoon', 'evening']);
  assert.deepEqual(sections[0].rows.map((r) => `${r.kind} ${rowMinute(r)}`), ['slot 480', 'marker 495', 'slot 495', 'marker 587', 'marker 679']);
  assert.equal(rowWindow(D, sections[0].rows[2])?.name, 'Shubh');
  assert.equal(rowWindow(D, sections[0].rows[4]), undefined);
  assert.deepEqual(sections[1].rows.map(rowMinute), [955, 1047]);

  const alone = buildAgenda(D, [ev('a', { startMin: 480, endMin: 540 })], resolveAll(data([], [tk('t', { date: D, startMin: 500 })])), NO_FILTERS, people, true, timingBoundaries(D));
  assert.deepEqual(alone.periods[0].slots.map((s) => s.startMin), [480, 500]);
});

test('events explain how they fit the timings', () => {
  const sun = '2027-04-04';
  const notes = (d: string, a: number, b: number) => crossings(d, a, b).map((c) => c.text);
  assert.deepEqual(notes(sun, 570, 600), ['Labh begins at 9:46 AM']);
  assert.deepEqual(notes(sun, 675, 690), []);
  assert.deepEqual(notes(D, 990, 1050), ['Amrit ends at 5:27 PM']);
  assert.deepEqual(notes(D, 570, 600), ['Rog begins at 9:47 AM']);
  assert.deepEqual(notes(D, 1110, 1200), ['Labh begins at 6:59 PM']);
  assert.match(describeFit(D, 510, 570)[0].text, /Fully inside Shubh/);
  assert.match(describeFit(D, 990, 1050)[0].text, /runs 3m past/);
  assert.match(describeFit(sun, 570, 600)[0].text, /16m after/);
  assert.equal(shortTitle('Baraat (Labh 9:46)'), 'Baraat');
  assert.equal(shortTitle('Ceremony: Swagatam'), 'Swagatam');
  assert.equal(liveStatus(D, 577)?.text, 'Now in Shubh · 10m left');
  assert.equal(liveStatus(D, 480)?.text, 'Shubh begins in 15m');
  assert.equal(liveStatus(D, 1300), null);
});

test('live view and overdue tasks', () => {
  const now = { date: D, min: 630 };
  const d = data([ev('a'), ev('b', { startMin: 700, endMin: 760 })], [
    tk('late', { date: D, startMin: 600 }), tk('soon', { date: D, startMin: 680 }), tk('later', { date: D, startMin: 900 }),
  ]);
  const v = liveView(D, d.events, resolveAll(d), now);
  assert.deepEqual([v.current[0].id, v.next?.id, v.late.map((r) => r.task.id), v.soon.map((r) => r.task.id)], ['a', 'b', ['late'], ['soon']]);
  assert.equal(isLate({ date: D, startMin: null, endMin: null }, false, now), false);
  assert.equal(isLate({ date: '2027-04-02', startMin: null, endMin: null }, false, now), true);
  assert.equal(isLate({ date: '2027-04-02', startMin: null, endMin: null }, true, now), false);
});

test('shifting can absorb a delay in buffers', () => {
  const d = data([
    ev('a', { startMin: 600, endMin: 660 }), ev('buf', { startMin: 660, endMin: 690, category: 'Rest & buffer' }),
    ev('c', { startMin: 690, endMin: 750 }),
  ], [tk('t', { date: D, startMin: 610 }), tk('u', { date: D, startMin: 700 })]);
  const o = { from: 600, until: null, delta: 15, useBuffers: true, includeTasks: true };
  const plan = (x = {}) => planShift(D, d.events, resolveAll(d), { ...o, ...x });
  assert.deepEqual(plan().map((r) => [r.id, r.to.start, r.to.end]), [['a', 615, 675], ['t', 625, null], ['buf', 675, 690]]);
  assert.equal(plan({ delta: 45 }).find((r) => r.id === 'c')?.to.start, 710);
  assert.equal(plan({ useBuffers: false, until: 690 }).length, 3);
  assert.equal(toMoveSet(plan({ useBuffers: false })).events.length, 3);
  assert.ok(plan({ delta: -700 })[0].invalid);
  const ritual = planShift(D, [ev('r', { startMin: 510, endMin: 570, category: 'Ritual' })], [], { ...o, from: 0, delta: 90 });
  assert.equal(ritual[0].warning, 'Moves out of Shubh');
});

test('grouping, lists and contact links', () => {
  const steps = ['One', 'Two', 'Three'].map((s, i) => ev(s, { title: `Ceremony: ${s}`, category: 'Ritual', startMin: 600 + i * 15, endMin: 615 + i * 15 }));
  assert.equal(findRuns(steps).get('Two')?.endMin, 645);
  assert.deepEqual(dayHighlights(steps), ['Ceremony']);
  const one = (title: string, category: 'Ritual' | 'Travel' = 'Ritual') => dayHighlights([ev('x', { title, category })]);
  assert.deepEqual(one('Baraat (Labh 9:46)'), ['Baraat']);
  assert.deepEqual(one('✈ Flight JFK→CUN 10:45–2:02', 'Travel'), ['✈ Flight JFK→CUN']);
  assert.deepEqual(one('Venue / vendor checks'), ['Venue / vendor checks']);
  assert.deepEqual(one('Lunch / rinse / rest'), ['Lunch']);
  assert.match(dayText(D, data(steps, [])), /10–10:45 AM: Ceremony$/);
  const list = parseList('- Grace pack bags on Friday\n\n2. [ ] Call DJ at 3pm\n', [grace], '2027-03-29');
  assert.deepEqual(list.map((t) => [t.title, t.date, t.startMin]), [['Pack bags', '2027-04-02', null], ['Call DJ', null, 900]]);
  assert.equal(parseQuickAdd('Iron Saturday outfits', [], D).date, null);
  assert.equal(whatsappUrl('(212) 555-0100'), 'https://wa.me/12125550100');
  assert.equal(whatsappUrl('+52 998 555 0100', 'a b'), 'https://wa.me/529985550100?text=a%20b');
  assert.equal(whatsappUrl(''), 'https://wa.me/');
});

test('a shift can be undone', async () => {
  const calls: number[][] = [];
  const store = createScheduleStore(fakeApi(data([ev('e')], []), {
    move: async (m) => {
      calls.push([m.events[0].startMin, m.events[0].revision]);
      return { events: [{ ...ev('e'), startMin: m.events[0].startMin, revision: m.events[0].revision + 1 }], tasks: [] };
    },
  }), errors);
  await store.refresh();
  await store.move({ events: [{ id: 'e', revision: 0, startMin: 615, endMin: 675 }], tasks: [] }, 'Moved');
  store.getState().toast?.undo?.();
  await flush();
  assert.deepEqual(calls, [[615, 0], [600, 1]]);
});

test('a linked task can have its own due date', () => {
  const d = data([ev('e', { location: 'Beach', assigneeIds: ['g'] })], [tk('t', { eventId: 'e', dueDate: '2027-02-01', startMin: 600, endMin: 660, assigneeIds: ['g'] })]);
  const [r] = resolveAll(d);
  assert.deepEqual([r.date, r.event?.id, r.location], ['2027-02-01', 'e', '']);
  assert.equal(buildAgenda('2027-02-01', d.events, [r], NO_FILTERS, people).periods[0].slots[0].tasks.length, 1);
  assert.equal(planShift('2027-02-01', d.events, [r], { from: 0, until: null, delta: 15, useBuffers: false, includeTasks: true }).length, 1);
});

test('follow-ups and nudges', () => {
  const now = { date: '2027-02-01', min: 600 };
  const w = tk('w', { date: '2027-02-02', assigneeIds: ['b'], waitingOn: 'Priest', followUpDate: '2027-02-01' });
  assert.ok(needsFollowUp(w, now));
  assert.ok(!needsFollowUp({ ...w, followUpDate: '2027-02-02' }, now));
  const list = nudgeList([grace, binal], resolveAll(data([], [w, tk('soon', { date: '2027-02-08', assigneeIds: ['g'] }), tk('far', { date: '2027-02-09', assigneeIds: ['g'] })])), now);
  assert.deepEqual(list.map((n) => [n.person.id, n.tasks.map((r) => r.task.id)]), [['g', ['soon']]]);
  assert.match(nudgeText(grace, list[0].tasks, 'https://x'), /• soon \(Mon, Feb 8\)[\s\S]*https:\/\/x/);
});

test('packing lists and bags', () => {
  const item = (id: string, list: string, bag: string) => ({ id, list, bag, item: id, priestConfirmed: false, packed: false, ownerId: null });
  const items = [item('a', 'Wedding', ''), item('b', 'Decor', 'Suitcase')];
  assert.deepEqual(packingLists(items), ['Decor', 'Graha Shanti', 'Wedding']);
  assert.deepEqual(groupByBag(items).map((g) => g.bag), ['Suitcase', 'No bag yet']);
});

test('offline fallback is read-only and recovers', async () => {
  let online = false;
  const d = data([], [tk('t')]);
  let saved = { data: d, savedAt: 5 };
  const store = createScheduleStore(fakeApi(d, { load: async () => { if (!online) throw new Error('down'); return d; } }), errors,
    { read: () => saved, write: (x, savedAt) => { saved = { data: x, savedAt }; } });
  await store.refresh();
  assert.equal(store.getState().offlineSince, 5);
  store.toggleTask('t');
  await flush();
  assert.equal(store.getState().data?.tasks[0].done, false);
  assert.match(store.getState().toast?.message ?? '', /offline/);
  online = true;
  await store.refresh();
  assert.equal(store.getState().offlineSince, null);
  assert.ok(saved.savedAt > 5);
});
