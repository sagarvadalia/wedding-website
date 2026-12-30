import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ChevronRight, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { markersFor, rowMinute, rowWindow, timingBoundaries, timingsFor, timingsTouching, withMarkers, type Timing } from './auspicious';
import { CATEGORY_STYLE, useSchedule } from './context';
import { buildAgenda, buildGrid, emptyEvent, emptyTask, eventFields, eventMatches, hasFilters, progress, taskFields, taskMatches, type AgendaEvent, type Filters, type Item, type ResolvedTask } from './model';
import { EventCard, TaskRow } from './rows';
import { DAY, formatDuration, formatRange, formatShortTime, formatTime, periodOf } from './time';
import { CrossingNotes, TimingChip, TimingMarker, TimingRail, TimingsPanel } from './Timings';
import { Btn, CheckCircle, Empty, PersonChip, TentativeTag } from './ui';
import { LiveCard } from './LiveCard';
import { findRuns, minutesInto, type Run } from './planning';

const NESTED_LIMIT = 4;

function NestedTasks({ tasks, compact }: { tasks: ResolvedTask[]; compact: boolean }) {
  const [expanded, setExpanded] = useState<boolean | null>(null);
  if (tasks.length === 0) return null;
  const { done, total } = progress(tasks.map((t) => t.task));
  const open = expanded ?? !compact;
  const limit = expanded ? total : NESTED_LIMIT;
  return (
    <div className="mx-1.5 mb-1.5 rounded-md bg-white/90">
      {(compact || !open) && (
        <button type="button" aria-expanded={open} onClick={() => setExpanded(!open)} className="flex w-full items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600">
          <ChevronRight className={cn('size-3.5 transition-transform', open && 'rotate-90')} />{done}/{total} tasks done
        </button>
      )}
      {open && tasks.slice(0, limit).map((r) => <TaskRow key={r.task.id} r={r} showEvent={false} showTime={!r.inheritsTime} />)}
      {open && total > limit && (
        <button type="button" onClick={() => setExpanded(true)} className="w-full px-3 py-1 text-left text-xs font-medium text-ocean-deep hover:underline">
          Show {total - limit} more tasks
        </button>
      )}
    </div>
  );
}

function EventBlock({ item, compact, now }: { item: AgendaEvent; compact: boolean; now: number | null }) {
  const { event } = item;
  const live = now !== null && event.startMin <= now && now < event.endMin;
  const past = now !== null && event.endMin <= now && item.tasks.every((t) => t.task.done);
  return (
    <EventCard event={event} contextOnly={item.contextOnly} compact={compact} live={live} past={past}>
      <NestedTasks tasks={item.tasks} compact={compact} />
    </EventCard>
  );
}

function Section({ title, meta, timings = [], open, onToggle, children }: {
  title: string; meta?: string; timings?: Timing[]; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  return (
    <section>
      <h3 className="sticky top-0 z-10 bg-sand-pearl/95 font-body backdrop-blur">
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 py-2 text-left text-sm font-semibold text-slate-800">
          <ChevronRight className={cn('size-4 text-slate-400 transition-transform', open && 'rotate-90')} />
          {title}
          {meta && <span className="font-normal text-slate-500">{meta}</span>}
          {timings.length > 0 && (
            <span className="ml-auto flex flex-wrap gap-1">
              {timings.map((t) => <TimingChip key={t.id} timing={t} />)}
            </span>
          )}
        </button>
      </h3>
      {open && children}
    </section>
  );
}

function NowLine() {
  return (
    <div id="agenda-now" className="flex scroll-mt-24 items-center gap-2 py-1 text-xs font-semibold text-red-600" aria-label="Current time">
      Now<span className="h-0.5 flex-1 bg-red-500" />
    </div>
  );
}

export function AgendaView({ day, filters, compact, onClear }: { day: string; filters: Filters; compact: boolean; onClear: () => void }) {
  const { data, tasks, people, openEditor, now: clock } = useSchedule();
  const wide = useMediaQuery('(min-width: 1024px)');
  const [closed, setClosed] = useState<string[]>([]);
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const into = minutesInto(day, clock);
  // Keep last night's schedule live while something is still running.
  const now = clock.date === day || (into >= DAY && data.events.some((e) => e.date === day && e.endMin > into)) ? into : null;
  const toggle = (key: string) => setClosed((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]));
  const { anytime, periods } = buildAgenda(day, data.events, tasks, filters, people, wide, timingBoundaries(day));
  const slots = periods.flatMap((p) => p.slots);
  const split = slots.some((s) => s.tasks.length > 0) && slots.some((s) => s.events.length > 0);

  // While filtering, only mark the timings that the remaining items touch.
  const filtered = hasFilters(filters);
  const timings = timingsFor(day).filter((t) => !filtered || slots.some((s) =>
    [...s.events.map((e) => e.event), ...s.tasks].some((i) => i.startMin !== null && timingsTouching(day, i.startMin, i.endMin).includes(t))));
  const sections = withMarkers(periods, markersFor(day, timings));
  const nowRow = now === null ? undefined : sections.flatMap((p) => p.rows).find((r) => rowMinute(r) > now);
  const gutter = timingsFor(day).length > 0 ? 'pl-2.5' : '';
  const jump = (t: Timing) => {
    flushSync(() => setClosed((c) => c.filter((k) => k !== periodOf(t.startMin))));
    const el = document.getElementById(`timing-${t.id}`);
    el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el?.focus({ preventScroll: true });
  };
  const canJump = (t: Timing) => timings.includes(t);
  const grid = split ? 'lg:grid-cols-[5.5rem_minmax(0,1.1fr)_minmax(0,1fr)]' : 'lg:grid-cols-[5.5rem_minmax(0,1fr)]';
  const addDefaults = { assigneeIds: filters.personIds };

  // Track how far the day's events reach so free time can be called out.
  const gaps = new Map<number, number>();
  let reach: number | null = null;
  for (const s of slots) {
    if (reach !== null && s.startMin - reach >= 60) gaps.set(s.startMin, s.startMin - reach);
    const ends = [...s.events.map((e) => e.event.endMin), ...s.tasks.map((t) => t.endMin ?? t.startMin ?? 0)];
    reach = Math.max(reach ?? 0, ...ends);
  }

  return (
    <div className="space-y-2">
      {now !== null && (
        <LiveCard day={day} onJump={nowRow ? () => {
          flushSync(() => setClosed([]));
          document.getElementById('agenda-now')?.scrollIntoView({ block: 'center' });
        } : undefined} />
      )}
      <TimingsPanel date={day} events={data.events} onJump={jump} canJump={canJump} />
      {anytime.length === 0 && slots.length === 0 && (
        hasFilters(filters)
          ? <Empty title="Nothing on this day matches"><Btn className="mt-3" onClick={onClear}>Clear filters</Btn></Empty>
          : <Empty title="Nothing planned this day yet"><Btn className="mt-3" onClick={() => openEditor({ kind: 'event', existing: null, fields: emptyEvent(day) })}><Plus />Add event</Btn></Empty>
      )}
      {anytime.length > 0 && (
        <Section title="Anytime today" open={!closed.includes('any')} onToggle={() => toggle('any')} meta={`${anytime.length} ${anytime.length === 1 ? 'task' : 'tasks'}`}>
          <div className="grid gap-x-4 rounded-lg border border-slate-200 bg-white p-1.5 md:grid-cols-2">
            {anytime.map((r) => <TaskRow key={r.task.id} r={r} />)}
          </div>
        </Section>
      )}
      {split && (
        <div className={cn('hidden gap-4 text-xs font-semibold tracking-wide text-slate-500 uppercase lg:grid', grid, gutter)}>
          <span /><span>Events</span><span>Tasks</span>
        </div>
      )}
      {sections.map((period) => {
        const count = period.slots.reduce((n, s) => n + s.events.length + s.tasks.length, 0);
        const inPeriod = timings.filter((t) => period.rows.some((r) => (r.kind === 'marker' ? r.marker.timing === t : rowWindow(day, r) === t)));
        const runs = filtered ? new Map<string, Run>() : findRuns(period.slots.flatMap((s) => (s.events.length === 1 ? [s.events[0].event] : [])));
        const isFolded = (run: Run) => folded[run.id] ?? (compact && !(now !== null && run.startMin <= now && now < run.endMin));
        const runTasks = (run: Run) => period.slots.flatMap((s) => s.events.filter((e) => runs.get(e.event.id) === run).flatMap((e) => e.tasks)).map((t) => t.task);
        return (
          <Section key={period.key} title={period.label} meta={count > 0 ? `${count} ${count === 1 ? 'item' : 'items'}` : undefined}
            timings={inPeriod} open={!closed.includes(period.key)} onToggle={() => toggle(period.key)}>
            <ol>
              {period.rows.map((row) => {
                const inside = rowWindow(day, row);
                const rail = inside && timings.includes(inside) ? <TimingRail timing={inside} /> : null;
                if (row.kind === 'marker') {
                  return (
                    <li key={`${row.marker.kind}-${row.marker.timing.id}`} className={cn('relative', gutter)}>
                      {rail}
                      {row === nowRow && <NowLine />}
                      <TimingMarker marker={row.marker} grid={grid} />
                    </li>
                  );
                }
                const { slot } = row;
                const run = slot.events.length === 1 ? runs.get(slot.events[0].event.id) : undefined;
                const hidden = run !== undefined && isFolded(run);
                const header = run && run.id === slot.events[0].event.id && (() => {
                  const p = progress(runTasks(run));
                  return (
                    <button type="button" aria-expanded={!hidden} onClick={() => setFolded((f) => ({ ...f, [run.id]: !hidden }))}
                      className="my-1 flex w-full flex-wrap items-center gap-x-2 rounded-md bg-slate-200/60 px-2 py-1.5 text-left text-sm hover:bg-slate-200">
                      <ChevronRight className={cn('size-4 text-slate-500 transition-transform', !hidden && 'rotate-90')} aria-hidden />
                      <span className="font-semibold text-slate-900">{run.name}</span>
                      <span className="text-xs text-slate-600 tabular-nums">{formatRange(run.startMin, run.endMin)} · {run.events.length} steps{p.total > 0 && ` · ${p.done}/${p.total} tasks done`}</span>
                    </button>
                  );
                })();
                if (hidden && slot.tasks.length === 0) {
                  return <li key={slot.startMin} className={cn('relative', gutter)}>{rail}{row === nowRow && <NowLine />}{header}</li>;
                }
                const shownEvents = hidden ? [] : slot.events;
                const gap = gaps.get(slot.startMin);
                const parallel = slot.events.length + slot.tasks.filter((t) => t.startMin === slot.startMin).length;
                return (
                  <li key={slot.startMin} className={cn('relative', gutter)}>
                    {rail}
                    {gap !== undefined && !hasFilters(filters) && (
                      <p className="py-1 pl-[6.5rem] text-xs text-slate-400 max-lg:pl-[5.25rem]">{formatDuration(gap)} free</p>
                    )}
                    {row === nowRow && <NowLine />}
                    {header}
                    <div className={cn('group/slot grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 border-t border-slate-200/80 lg:gap-x-4', grid, compact ? 'py-0.5' : 'py-1.5')}>
                      <div className={cn('row-span-2 lg:row-span-1', compact ? 'pt-0.5' : 'pt-1.5')}>
                        <p className="text-sm font-semibold whitespace-nowrap text-slate-900 tabular-nums">{formatTime(slot.startMin)}</p>
                        {parallel > 1 && !compact && <p className="text-xs text-slate-500">{parallel} at once</p>}
                        {slot.startMin < 1440 && (
                          <button type="button" aria-label={`Add task at ${formatTime(slot.startMin)}`}
                            onClick={() => openEditor({ kind: 'task', existing: null, fields: emptyTask({ ...addDefaults, date: day, startMin: slot.startMin }) })}
                            className={cn('mt-0.5 hidden items-center gap-0.5 text-xs text-slate-500 opacity-0 group-hover/slot:opacity-100 hover:text-ocean-deep focus:opacity-100', parallel === 1 && !compact && 'lg:inline-flex')}>
                            <Plus className="size-3" />Task
                          </button>
                        )}
                      </div>
                      {(shownEvents.length > 0 || split) && (
                        <div className={cn('space-y-1.5', shownEvents.length === 0 && 'hidden lg:block')}>
                          {shownEvents.map((item) => <EventBlock key={item.event.id} item={item} compact={compact} now={now} />)}
                        </div>
                      )}
                      {slot.tasks.length > 0 && (
                        <div className={cn('col-start-2 self-start rounded-lg border border-slate-200 bg-white p-0.5 lg:col-start-auto', shownEvents.length > 0 && 'mt-1.5 lg:mt-0')}>
                          {slot.tasks.map((r) => <TaskRow key={r.task.id} r={r} showTime={r.endMin !== null || r.startMin !== slot.startMin} />)}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Section>
        );
      })}
    </div>
  );
}

function GridCell({ item }: { item: Item }) {
  const { store, openEditor, conflicts } = useSchedule();
  const clash = conflicts.has(item.id);
  const time = item.startMin === null ? '' : formatRange(item.startMin, item.endMin);
  if (item.kind === 'event') {
    const style = CATEGORY_STYLE[item.event.category];
    return (
      <button type="button" onClick={() => openEditor({ kind: 'event', existing: item.event, fields: eventFields(item.event) })}
        style={{ borderLeftColor: style.accent, backgroundColor: style.tint }}
        className={cn('block w-full rounded border-l-4 px-2 py-1 text-left text-xs', clash && 'ring-2 ring-amber-400')}>
        <span className="block text-slate-500 tabular-nums">{time}{clash && ' · overlap'}</span>
        <span className="font-semibold text-slate-900">{item.event.title}</span>
        {item.event.tentative && <span className="ml-1.5"><TentativeTag /></span>}
        <CrossingNotes event={item.event} />
      </button>
    );
  }
  const { task, event } = item.resolved;
  return (
    <div className={cn('flex items-start gap-2 rounded border bg-white px-2 py-1.5 text-xs', clash ? 'border-amber-400 bg-amber-50' : 'border-slate-200')}>
      <CheckCircle checked={task.done} label={task.title} onToggle={() => store.toggleTask(task.id)} />
      <button type="button" onClick={() => openEditor({ kind: 'task', existing: task, fields: taskFields(task) })} className="min-w-0 flex-1 text-left">
        {time && <span className="block text-slate-500 tabular-nums">{time}{clash && <span className="font-medium text-amber-800"> · overlap</span>}</span>}
        <span className={cn('block text-[13px] leading-5 break-words text-slate-900', task.done && 'text-slate-400 line-through')}>{task.title}</span>
        {event && <span className="block text-slate-500">{event.title}</span>}
        {!task.done && task.waitingOn && <span className="block font-medium text-slate-600">Waiting on {task.waitingOn}</span>}
      </button>
    </div>
  );
}

export function GridView({ day, filters }: { day: string; filters: Filters }) {
  const { data, tasks, people, openEditor } = useSchedule();
  const ids = filters.personIds.length ? filters.personIds : data.people.map((p) => p.id);
  const visibleTasks = tasks.filter((r) => taskMatches(r, filters, people));
  const visibleEvents = data.events.filter((e) => (e.assigneeIds.length === 0 ? eventMatches(e, { ...filters, personIds: [] }, people) : eventMatches(e, filters, people)));
  const timings = timingsFor(day);
  const { columns, rows } = buildGrid(day, ids, visibleEvents, visibleTasks, timings.map((t) => t.startMin));
  if (columns.length === 0) {
    return (
      <div className="space-y-3">
        <TimingsPanel date={day} events={data.events} />
        <Empty title="No one has anything assigned this day">Assign tasks or events to people to compare them side by side.</Empty>
      </div>
    );
  }
  const hasShared = rows.some((r) => r.shared.length > 0);
  const template = `${timings.length ? '7rem' : '4.5rem'} ${hasShared ? 'minmax(10rem, 1fr) ' : ''}repeat(${columns.length}, minmax(10rem, 1fr))`;

  return (
    <div className="space-y-3">
    <TimingsPanel date={day} events={data.events} />
    <div className="max-h-[75vh] overflow-auto rounded-xl border border-slate-200 bg-white">
      <div className="grid min-w-max" style={{ gridTemplateColumns: template }}>
        <div className="contents">
          <div className="sticky top-0 left-0 z-20 border-b border-slate-200 bg-white" />
          {hasShared && <div className="sticky top-0 z-10 border-b border-l border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-600">Schedule</div>}
          {columns.map((id) => {
            const p = people.get(id);
            return <div key={id} className="sticky top-0 z-10 border-b border-l border-slate-200 bg-white px-2 py-2">{p && <PersonChip person={p} />}</div>;
          })}
        </div>
        {rows.map((row) => (
          <div key={row.hour ?? 'any'} className="contents">
            <div className="sticky left-0 z-[5] border-b border-slate-100 bg-white px-2 py-2 text-xs font-semibold text-slate-700">
              {row.hour === null ? 'Anytime' : formatShortTime(row.hour)}
              {row.hour !== null && timingsTouching(day, row.hour, row.hour + 60).map((t) => (
                <div key={t.id} className="mt-1 font-normal">
                  <TimingChip timing={t} withRange={false} />
                  {t.startMin > (row.hour ?? 0) && <span className="block text-[11px] text-slate-500">from {formatShortTime(t.startMin)}</span>}
                  {t.kind === 'window' && t.endMin < (row.hour ?? 0) + 60 && <span className="block text-[11px] text-slate-500">until {formatShortTime(t.endMin)}</span>}
                </div>
              ))}
            </div>
            {hasShared && (
              <div className="space-y-1 border-b border-l border-slate-100 p-1.5">
                {row.shared.map((e) => <GridCell key={e.id} item={{ kind: 'event', id: e.id, date: e.date, startMin: e.startMin, endMin: e.endMin, event: e }} />)}
              </div>
            )}
            {columns.map((id) => {
              const items = row.cells.get(id) ?? [];
              return (
                <div key={id} className="group space-y-1 border-b border-l border-slate-100 p-1.5">
                  {items.map((item) => <GridCell key={item.id} item={item} />)}
                  {items.length === 0 && (row.hour === null || row.hour < 1440) && (
                    <button type="button" aria-label={`Add task for ${people.get(id)?.name}`}
                      onClick={() => openEditor({ kind: 'task', existing: null, fields: emptyTask({ assigneeIds: [id], date: day, startMin: row.hour }) })}
                      className="grid h-8 w-full place-items-center rounded text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-50 focus:opacity-100">
                      <Plus className="size-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
    </div>
  );
}
