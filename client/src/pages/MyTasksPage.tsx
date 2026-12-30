import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarDays, Hourglass, MapPin, Phone, Printer, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { groupByDay, progress } from '@/features/schedule/model';
import { cachePersonalSchedule, cachedPersonalSchedule, capturePersonalToken, forgetPersonalToken } from '@/features/schedule/personalLink';
import { isLate, packingLists } from '@/features/schedule/planning';
import { enableOffline } from '@/features/schedule/offline';
import { useVenueClock } from '@/features/schedule/useLiveMinute';
import { TimingsStrip } from '@/features/schedule/Timings';
import { absoluteMinute, formatDay, formatDuration, formatRange } from '@/features/schedule/time';
import type { PersonalEvent, PersonalSchedule, PersonalTask } from '@/features/schedule/types';
import { Btn, CheckCircle, ContactLinks, Empty, ProgressBar, TentativeTag } from '@/features/schedule/ui';

class LinkError extends Error {
  readonly status: number;
  constructor(status: number) { super(`Request failed (${status})`); this.status = status; }
}

async function request<T>(token: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/my-tasks${path}`, {
    method: body === undefined ? 'GET' : 'PUT',
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new LinkError(res.status);
  const data: T = await res.json();
  return data;
}

type Entry = { date: string | null; startMin: number | null } & ({ task: PersonalTask; event?: never } | { event: PersonalEvent; task?: never });

function Meta({ time, location, event, withNames, late, waitingOn }: { time: string; location: string; event?: string; withNames?: string[]; late?: boolean; waitingOn?: string }) {
  return (
    <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-slate-600">
      {time && <span className="font-semibold text-slate-800">{time}</span>}
      {late && <span className="font-semibold text-red-700">Overdue</span>}
      {waitingOn && <span className="inline-flex items-center gap-1 font-medium text-slate-700"><Hourglass className="size-3.5" aria-hidden />Waiting on {waitingOn}</span>}
      {location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{location}</span>}
      {event && <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden />{event}</span>}
      {withNames && withNames.length > 0 && <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden />with {withNames.join(', ')}</span>}
    </div>
  );
}

export function MyTasksPage() {
  const [token, setToken] = useState(capturePersonalToken);
  const [schedule, setSchedule] = useState<PersonalSchedule | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'invalid' | 'error'>('loading');
  const [notice, setNotice] = useState('');
  const [hideDone, setHideDone] = useState(false);
  const [offline, setOffline] = useState(false);
  const [chosenAll, setShowAll] = useState<boolean | null>(null);
  const [showPast, setShowPast] = useState(false);
  const now = useVenueClock();
  const pending = useRef(new Set<string>());
  const writes = useRef(0);

  const load = useCallback(async () => {
    if (!token) return;
    const seen = writes.current;
    try {
      const next = await request<PersonalSchedule>(token, '');
      if (seen === writes.current && pending.current.size === 0) { setSchedule(next); cachePersonalSchedule(next); }
      setOffline(false);
      setStatus('ready');
    } catch (err) {
      if (err instanceof LinkError && err.status === 401) { forgetPersonalToken(); setSchedule(null); setStatus('invalid'); return; }
      const saved = cachedPersonalSchedule();
      if (saved) setSchedule((s) => s ?? saved);
      setOffline(true);
      setStatus((s) => (s === 'ready' || saved ? 'ready' : 'error'));
    }
  }, [token]);

  useEffect(() => {
    document.title = 'My wedding tasks';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    const onHash = () => setToken(capturePersonalToken());
    window.addEventListener('hashchange', onHash);
    return () => { robots.remove(); window.removeEventListener('hashchange', onHash); };
  }, []);

  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') void load(); };
    void Promise.resolve().then(load);
    if (token) enableOffline();
    const slow = setTimeout(() => {
      const saved = cachedPersonalSchedule();
      if (saved) { setSchedule((s) => s ?? saved); setStatus((s) => (s === 'loading' ? 'ready' : s)); }
    }, 4000);
    const timer = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    window.addEventListener('offline', tick);
    return () => {
      clearTimeout(slow);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('online', tick);
      window.removeEventListener('offline', tick);
    };
  }, [load, token]);

  const mark = (id: string, done: boolean) =>
    setSchedule((s) => s && { ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, done } : t)) });

  const markPacked = (id: string, packed: boolean) =>
    setSchedule((s) => s && { ...s, pujaItems: s.pujaItems.map((i) => (i.id === id ? { ...i, packed } : i)) });

  async function save(id: string, path: string, body: object, apply: (on: boolean) => void, on: boolean) {
    if (!token || offline || pending.current.has(id)) return;
    pending.current.add(id);
    writes.current++;
    setNotice('');
    apply(on);
    let reload = false;
    try {
      await request(token, path, body);
    } catch (err) {
      apply(!on);
      if (err instanceof LinkError && err.status === 401) { forgetPersonalToken(); setSchedule(null); setStatus('invalid'); }
      else if (err instanceof LinkError && err.status === 404) { setNotice('That task was changed or removed. Your list has been updated.'); reload = true; }
      else setNotice("That didn't save. Check your connection and try again.");
    } finally {
      pending.current.delete(id);
      writes.current++;
    }
    if (reload) void load();
  }
  useEffect(() => {
    if (schedule && pending.current.size === 0) cachePersonalSchedule(schedule);
  }, [schedule]);

  const toggle = (task: PersonalTask) => save(task.id, `/tasks/${task.id}/done`, { done: !task.done }, (on) => mark(task.id, on), !task.done);

  const shell = (content: ReactNode) => <main className="schedule-ui mx-auto w-full max-w-xl flex-1 px-4 py-8 text-slate-900">{content}</main>;

  if (!token || status === 'invalid') {
    return shell(<Empty title="This link isn't active">Ask Sagar or Grace for a new link to your tasks.</Empty>);
  }
  if (status === 'error') {
    return shell(<Empty title="Couldn't load your tasks"><Btn className="mt-3" onClick={() => { setStatus('loading'); void load(); }}>Try again</Btn></Empty>);
  }
  if (!schedule) return shell(<p role="status" className="py-16 text-center text-slate-500">Loading your tasks…</p>);

  const { done, total } = progress(schedule.tasks);
  const nowAbs = absoluteMinute(now.date, now.min);
  // Someone given the full schedule and nothing of their own starts on the full schedule.
  const showAll = chosenAll ?? (schedule.fullSchedule && total === 0 && schedule.pujaItems.length === 0 && !schedule.events.some((e) => e.mine));
  const entries: Entry[] = [
    ...schedule.events.filter((e) => e.mine || showAll).map((event) => ({ date: event.date, startMin: event.startMin, event })),
    ...schedule.tasks.filter((t) => !(hideDone && t.done)).map((task) => ({ date: task.date, startMin: task.startMin, task })),
  ];
  const groups = groupByDay(entries);
  const finished = (g: (typeof groups)[number]) => g.date !== null && g.date < now.date && g.items.every((i) => (i.event ? absoluteMinute(i.event.date, i.event.endMin) <= nowAbs : i.task.done));
  const pastCount = groups.filter(finished).length;
  const packed = schedule.pujaItems.filter((i) => i.packed).length;
  const startsIn = (t: PersonalTask) => absoluteMinute(t.date ?? now.date, t.startMin ?? 0) - nowAbs;
  const upNext = groupByDay(schedule.tasks.filter((t) => !t.done && t.date && t.startMin !== null && absoluteMinute(t.date, t.endMin ?? t.startMin) >= nowAbs))[0]?.items[0];

  return shell(
    <div className="space-y-6">
      <header className="space-y-3">
        <p className="text-sm font-medium text-ocean-caribbean">Sagar & Grace's wedding</p>
        <h1 className="text-3xl text-ocean-deep">Hi {schedule.name}</h1>
        {total > 0 && (
          <div className="space-y-1.5">
            <p className="text-sm text-slate-600">{done === total ? 'All done. Thank you!' : `${done} of ${total} tasks done`}</p>
            <ProgressBar done={done} total={total} />
          </div>
        )}
        <div className="flex items-center justify-between print:hidden">
          {done + packed > 0 ? <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" className="size-4" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />Hide completed</label> : <span />}
          <div className="flex">
            {schedule.contacts.length > 0 && <Btn tone="ghost" onClick={() => document.getElementById('who-to-call')?.scrollIntoView({ block: 'center' })}><Phone />Call for help</Btn>}
            {entries.length > 0 && <Btn tone="ghost" onClick={() => window.print()}><Printer />Print</Btn>}
          </div>
        </div>
      </header>

      {schedule.fullSchedule && (
        <div className="flex rounded-lg border border-slate-300 bg-white p-1 print:hidden" role="group" aria-label="Show">
          {[false, true].map((all) => (
            <button key={String(all)} type="button" aria-pressed={showAll === all} onClick={() => setShowAll(all)}
              className={cn('h-10 flex-1 rounded-md text-sm font-medium', showAll === all ? 'bg-ocean-deep text-white' : 'text-slate-600')}>
              {all ? 'Full schedule' : 'My list'}
            </button>
          ))}
        </div>
      )}

      {offline && <p role="status" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">You're offline. This is the last version you loaded, and changes won't save until you reconnect.</p>}
      {notice && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{notice}</p>}

      {upNext?.date && (
        <div className="rounded-xl bg-ocean-deep px-4 py-3 text-white print:hidden">
          <p className="text-xs font-semibold tracking-wide text-gold-light uppercase">{startsIn(upNext) <= 0 ? 'Happening now' : startsIn(upNext) <= 180 ? `Up next · in ${formatDuration(startsIn(upNext))}` : `Up next · ${formatDay(upNext.date)}`} · {formatRange(upNext.startMin, upNext.endMin)}</p>
          <p className="mt-0.5 font-medium">{upNext.title}</p>
          {upNext.location && <p className="text-sm text-white/75">{upNext.location}</p>}
        </div>
      )}

      {pastCount > 0 && !showPast && <Btn className="w-full print:hidden" onClick={() => setShowPast(true)}>Show {pastCount} earlier {pastCount === 1 ? 'day' : 'days'}</Btn>}

      {entries.length === 0 && schedule.pujaItems.length === 0 && <Empty title={total > 0 ? 'Nothing left to do' : 'Nothing assigned to you yet'}>{total === 0 && 'New tasks will show up here.'}</Empty>}

      {groups.filter((g) => showPast || !finished(g)).map((g) => (
        <section key={g.date ?? 'none'}>
          <h2 className="mb-2 font-body text-base font-semibold text-ocean-deep">{g.date ? formatDay(g.date, 'long') : 'Whenever you can'}{g.date === now.date && ' · Today'}</h2>
          <TimingsStrip date={g.date} className="mb-2" />
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {g.items.map((entry) => entry.event ? (
              <li key={entry.event.id} className={cn('border-l-4 px-4 py-3 first:rounded-t-xl last:rounded-b-xl', entry.event.mine ? 'border-l-gold bg-amber-50/50' : 'border-l-slate-300', absoluteMinute(entry.event.date, entry.event.endMin) <= nowAbs && 'opacity-55')}>
                <p className="font-semibold">
                  {absoluteMinute(entry.event.date, entry.event.startMin) <= nowAbs && nowAbs < absoluteMinute(entry.event.date, entry.event.endMin) && <span className="mr-2 rounded bg-ocean-deep px-1.5 py-0.5 text-xs text-white">Now</span>}
                  {entry.event.title} {entry.event.tentative && <TentativeTag />}
                </p>
                <Meta time={formatRange(entry.event.startMin, entry.event.endMin)} location={entry.event.location} />
              </li>
            ) : (
              <li key={entry.task.id} className="flex items-start gap-4 px-4 py-3.5 break-inside-avoid">
                <CheckCircle large disabled={offline} checked={entry.task.done} label={entry.task.title} onToggle={() => void toggle(entry.task)} />
                <div className="min-w-0 flex-1">
                  <p className={cn('text-base leading-7 font-medium break-words', entry.task.done && 'text-slate-400 line-through')}>{entry.task.title}</p>
                  <Meta time={entry.task.startMin === null ? '' : formatRange(entry.task.startMin, entry.task.endMin)} location={entry.task.location} event={entry.task.eventTitle} withNames={entry.task.withNames} late={isLate(entry.task, entry.task.done, now)} waitingOn={entry.task.done ? '' : entry.task.waitingOn} />
                  {entry.task.notes && <p className="mt-1.5 text-sm whitespace-pre-line text-slate-700">{entry.task.notes}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {schedule.pujaItems.length > 0 && (
        <section>
          <h2 className="mb-2 font-body text-base font-semibold text-ocean-deep">Things to bring <span className="font-normal text-slate-500">· {packed} of {schedule.pujaItems.length} packed</span></h2>
          {packingLists(schedule.pujaItems).filter((list) => schedule.pujaItems.some((i) => i.list === list)).map((list) => (
            <div key={list} className="mb-3">
              <h3 className="mb-1 font-body text-sm font-medium text-slate-600">{list}</h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {schedule.pujaItems.filter((i) => i.list === list && !(hideDone && i.packed)).map((i) => (
                  <li key={i.id} className="flex items-center gap-4 px-4 py-3 break-inside-avoid">
                    <CheckCircle large disabled={offline} checked={i.packed} label={i.item} onToggle={() => void save(i.id, `/puja-items/${i.id}/packed`, { packed: !i.packed }, (on) => markPacked(i.id, on), !i.packed)} />
                    <span className="min-w-0 flex-1 break-words"><span className={cn(i.packed && 'text-slate-400 line-through')}>{i.item}</span>{i.bag && <span className="block text-sm text-slate-500">{i.bag}</span>}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {schedule.contacts.length > 0 && (
        <section id="who-to-call">
          <h2 className="mb-2 font-body text-base font-semibold text-ocean-deep">Who to call</h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {schedule.contacts.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{c.name}</p>
                  {c.role && <p className="text-sm text-slate-600">{c.role}</p>}
                  <p className="hidden text-sm print:block">{c.phone}</p>
                </div>
                <ContactLinks name={c.name} phone={c.phone} compact />
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-center text-xs text-slate-500">All times are local to Cancún.</p>
    </div>,
  );
}
