import { useState, type ReactNode } from 'react';
import { ChevronRight, CircleCheck, Link2, ListPlus, Send, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { timingsFor } from './auspicious';
import { UNASSIGNED, shareUrl, useSchedule } from './context';
import { nudgeText } from './export';
import { LiveCard } from './LiveCard';
import { eventFields, progress, taskFields, type ResolvedTask } from './model';
import { NUDGE_DAYS, dayHighlights, daysUntil, isLate, isWaiting, needsFollowUp, nudgeList, whatsappUrl } from './planning';
import { TaskRow } from './rows';
import { WEDDING_DAYS, addDays, formatDate as shortDay, formatDay, formatRange } from './time';
import { isPujaList, type Person } from './types';
import { Btn, ContactLinks, LinkBtn, ProgressBar } from './ui';

const CEREMONY_DAY = '2027-04-04';

export type Destination =
  | { view: 'day'; day: string }
  | { view: 'people'; personId: string | null }
  | { view: 'tasks'; who?: string; status?: 'waiting' }
  | { view: 'puja' };

function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-slate-200 bg-white p-4', className)}>
      <h3 className="mb-2 font-body text-sm font-semibold text-slate-900">{title}</h3>
      {children}
    </section>
  );
}

function Attention({ label, count, onClick }: { label: string; count: number; onClick: () => void }) {
  if (count === 0) return null;
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-slate-50">
        <span className="min-w-8 rounded-md bg-amber-100 px-1.5 py-0.5 text-center font-semibold text-amber-900 tabular-nums">{count}</span>
        <span className="flex-1">{label}</span>
        <ChevronRight className="size-4 text-slate-400" aria-hidden />
      </button>
    </li>
  );
}

function TaskList({ title, list }: { title: string; list: ResolvedTask[] }) {
  const [all, setAll] = useState(false);
  if (list.length === 0) return null;
  return (
    <Card title={title}>
      <div className="-mx-2">
        {(all ? list : list.slice(0, 5)).map((r) => (
          <div key={r.task.id} className="flex items-start">
            <span className="w-16 shrink-0 pt-2 pl-2 text-xs text-slate-500">{r.date && shortDay(r.date)}</span>
            <TaskRow r={r} quickAssign className="min-w-0 flex-1" />
          </div>
        ))}
      </div>
      {list.length > 5 && !all && <button type="button" onClick={() => setAll(true)} className="mt-1 text-xs font-medium text-ocean-deep hover:underline">Show all {list.length}</button>}
    </Card>
  );
}

function FollowUp({ r }: { r: ResolvedTask }) {
  const { store, now } = useSchedule();
  const [busy, setBusy] = useState(false);
  const save = async (change: { waitingOn?: string; followUpDate: string | null }, message: string) => {
    const before = taskFields(r.task);
    const report = (err: unknown) => store.notify(err instanceof Error ? err.message : "Couldn't save.", 'error');
    setBusy(true);
    try {
      const saved = await store.updateTask(r.task.id, r.task.revision, { ...before, ...change });
      store.notify(message, 'info', () => { store.dismiss(); store.updateTask(saved.id, saved.revision, before).catch(report); });
    } catch (err) {
      report(err);
      setBusy(false);
    }
  };
  return (
    <div className="pb-1.5">
      <TaskRow r={r} />
      <div className="flex flex-wrap gap-1 pl-9">
        <Btn tone="ghost" className="h-7 px-2 text-xs" disabled={busy} onClick={() => void save({ followUpDate: addDays(now.date, 3) }, 'Follow-up moved 3 days out')}>Again in 3 days</Btn>
        <Btn tone="ghost" className="h-7 px-2 text-xs" disabled={busy} onClick={() => void save({ waitingOn: '', followUpDate: null }, `No longer waiting on ${r.task.waitingOn}`)}>Heard back</Btn>
      </div>
    </div>
  );
}

function Nudge({ person, tasks }: { person: Person; tasks: ResolvedTask[] }) {
  const { store, openEditor } = useSchedule();
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{person.name}</span>
        <span className="block truncate text-xs text-slate-500">{tasks[0].task.title}{tasks.length > 1 && ` and ${tasks.length - 1} more`}</span>
      </span>
      {!person.phone ? (
        <Btn title={`Add ${person.name}'s phone number to send a WhatsApp reminder`} aria-label={`Add phone for ${person.name}`}
          onClick={() => openEditor({ kind: 'person', person })}>Add phone</Btn>
      ) : person.shareToken ? (
        <span className="ph-no-capture" data-sentry-mask>
          <LinkBtn href={whatsappUrl(person.phone, nudgeText(person, tasks, shareUrl(person.shareToken)))} label={`Nudge ${person.name} on WhatsApp`}><Send />Nudge</LinkBtn>
        </span>
      ) : (
        <Btn disabled={busy} title="Create a private link to include in the reminder" aria-label={`Create link for ${person.name}`}
          onClick={() => { setBusy(true); void store.issueLink(person.id).then(() => setBusy(false)); }}><Link2 />Create link</Btn>
      )}
    </li>
  );
}

export function OverviewView({ go }: { go: (d: Destination) => void }) {
  const { data, tasks, conflicts, days, now, openEditor } = useSchedule();
  const { done, total } = progress(data.tasks);
  const open = tasks.filter((r) => !r.task.done);
  const late = open.filter((r) => isLate(r, false, now));
  const upcoming = open.filter((r) => r.date !== null && !isLate(r, false, now) && r.date < WEDDING_DAYS[0]);
  const unassigned = open.filter((r) => r.task.assigneeIds.length === 0).length;
  const clashes = [...data.events.filter((e) => conflicts.has(e.id)).map((e) => e.date), ...open.filter((r) => conflicts.has(r.task.id)).map((r) => r.date ?? '')].sort();
  const tentative = data.events.filter((e) => e.tentative).sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin);
  const unconfirmed = data.pujaItems.filter((i) => isPujaList(i.list) && !i.priestConfirmed).length;
  const followUps = open.filter((r) => needsFollowUp(r.task, now)).sort((a, b) => (a.task.followUpDate ?? '').localeCompare(b.task.followUpDate ?? ''));
  const waiting = open.filter((r) => isWaiting(r.task)).length;
  const nudges = nudgeList(data.people, tasks, now);
  const unpacked = data.pujaItems.filter((i) => !i.packed).length;
  const busy = new Set([...open.flatMap((r) => r.task.assigneeIds), ...data.events.flatMap((e) => e.assigneeIds), ...data.pujaItems.flatMap((i) => i.ownerId ?? [])]);
  const unlinked = data.people.filter((p) => busy.has(p.id) && !p.shareToken);
  const contacts = data.people.filter((p) => p.keyContact && p.phone);
  const left = daysUntil(CEREMONY_DAY, now);
  const live = WEDDING_DAYS.includes(now.date);
  const clear = !waiting && !unassigned && !clashes.length && !tentative.length && !unpacked && !unconfirmed && !unlinked.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-body text-2xl font-semibold text-ocean-deep">{left > 1 ? `${left} days to go` : left === 1 ? 'Tomorrow is the day' : left === 0 ? 'Today is the day' : 'Congratulations!'}</h2>
          <p className="text-sm text-slate-600">Wedding ceremony on {formatDay(CEREMONY_DAY, 'long')}</p>
        </div>
        {total > 0 ? (
          <div className="w-full space-y-1 sm:w-64">
            <p className="text-sm text-slate-600">{done} of {total} tasks done</p>
            <ProgressBar done={done} total={total} />
          </div>
        ) : (
          <Btn tone="primary" onClick={() => openEditor({ kind: 'list', date: null, assigneeIds: [], text: '' })}><ListPlus />Add your first tasks</Btn>
        )}
      </div>

      {live && <LiveCard day={now.date} jumpLabel="Open today's schedule" onJump={() => go({ view: 'day', day: now.date })} />}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="min-w-0 space-y-4">
          <TaskList title={`Overdue (${late.length})`} list={live ? late.filter((r) => r.date !== now.date || r.startMin === null) : late} />
          {followUps.length > 0 && (
            <Card title={`Follow up (${followUps.length})`}>
              <div className="-mx-2 divide-y divide-slate-100">{followUps.map((r) => <FollowUp key={r.task.id} r={r} />)}</div>
            </Card>
          )}
          <Card title="Needs attention">
            {clear ? <p className="flex items-center gap-2 text-sm text-emerald-800"><CircleCheck className="size-4" aria-hidden />Everything is assigned and confirmed.</p> : (
              <ul className="-mx-2 empty:hidden">
                <Attention count={unassigned} label={unassigned === 1 ? 'Task with no one assigned' : 'Tasks with no one assigned'} onClick={() => go({ view: 'tasks', who: UNASSIGNED })} />
                <Attention count={waiting} label={waiting === 1 ? 'Task waiting on someone' : 'Tasks waiting on someone'} onClick={() => go({ view: 'tasks', status: 'waiting' })} />
                <Attention count={clashes.length} label="Double-booked items" onClick={() => go({ view: 'day', day: clashes[0] })} />
                <Attention count={unlinked.length} label={unlinked.length === 1 ? `${unlinked[0].name} needs a private link` : 'Helpers who need a private link'} onClick={() => go({ view: 'people', personId: unlinked[0].id })} />
                <Attention count={unconfirmed} label="Puja items to confirm with the priest" onClick={() => go({ view: 'puja' })} />
                <Attention count={unconfirmed === 0 ? unpacked : 0} label="Items left to pack" onClick={() => go({ view: 'puja' })} />
              </ul>
            )}
            {tentative.length > 0 && (
              <div className="mt-2 border-t border-slate-100 pt-2">
                <p className="mb-1 text-xs font-semibold text-slate-600">Events to confirm</p>
                {tentative.map((e) => (
                  <button key={e.id} type="button" onClick={() => openEditor({ kind: 'event', existing: e, fields: eventFields(e) })} className="-mx-2 flex w-[calc(100%+1rem)] items-baseline gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-50">
                    <span className="w-14 shrink-0 text-xs text-slate-500">{shortDay(e.date)}</span>
                    <span className="min-w-0 flex-1">{e.title}</span>
                  </button>
                ))}
              </div>
            )}
          </Card>
          {nudges.length > 0 && (
            <Card title="Send a reminder">
              <p className="-mt-1 mb-3 text-xs text-slate-500">People with tasks overdue or due in the next {NUDGE_DAYS} days. Opens WhatsApp with a message ready to send.</p>
              <ul className="space-y-2">{nudges.map((n) => <Nudge key={n.person.id} person={n.person} tasks={n.tasks} />)}</ul>
            </Card>
          )}
          <TaskList title="Before the trip" list={upcoming} />
          {contacts.length > 0 && (
            <Card title="Key contacts">
              <ul className="space-y-2">
                {contacts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{p.name}</span>{p.role && <span className="block truncate text-xs text-slate-500">{p.role}</span>}</span>
                    <ContactLinks name={p.name} phone={p.phone} compact />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card title="The week">
          <ul className="-mx-2 divide-y divide-slate-100">
            {days.filter((d) => WEDDING_DAYS.includes(d) || data.events.some((e) => e.date === d)).map((d) => {
              const events = data.events.filter((e) => e.date === d);
              const p = progress(tasks.filter((r) => r.date === d).map((r) => r.task));
              const span = events.length ? formatRange(Math.min(...events.map((e) => e.startMin)), Math.max(...events.map((e) => e.endMin))) : '';
              return (
                <li key={d}>
                  <button type="button" onClick={() => go({ view: 'day', day: d })} className={cn('flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-slate-50', d === now.date && 'bg-ocean-mist')}>
                    <span className="w-24 shrink-0 text-sm font-semibold">{formatDay(d)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm">
                        <span className="min-w-0">{dayHighlights(events).join(' · ') || 'Nothing planned'}</span>
                        {timingsFor(d).length > 0 && <Sparkles className="size-3.5 shrink-0 text-emerald-600" aria-label="Has auspicious timings" />}
                      </span>
                      <span className="block text-xs text-slate-500 tabular-nums">{span}</span>
                    </span>
                    {p.total > 0 && <span className="shrink-0 text-xs text-slate-500 tabular-nums">{p.done}/{p.total} done</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}
