import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { AlertTriangle, CalendarDays, Clock, Columns3, Copy, LayoutDashboard, Download, List, ListChecks, Plus, Printer, RefreshCw, Search, SlidersHorizontal, Sparkles, Trash2, Users, WifiOff, X } from 'lucide-react';
import type { Guest } from '@/lib/api';
import { cn } from '@/lib/utils';
import { timingsFor } from './auspicious';
import { errorMessage, errorStatus, scheduleApi } from './api';
import { ScheduleContext, copyText, fieldClass, personStyle, useSchedule, type Editor, type ScheduleContextValue } from './context';
import { AgendaView, GridView } from './DayView';
import { EditorSheet } from './Editor';
import { dayText, toCsv } from './export';
import { OverviewView, type Destination } from './OverviewView';
import { useVenueClock } from './useLiveMinute';
import { NO_FILTERS, allDays, emptyEvent, emptyTask, findConflicts, hasFilters, indexById, resolveAll, type Filters } from './model';
import { PeopleView } from './PeopleView';
import { PrintView, type PrintScope } from './PrintView';
import { PackingView } from './PackingView';
import { adminCache, enableOffline } from './offline';
import { QuickAdd } from './QuickAddBar';
import { createScheduleStore, type ScheduleStore, type Toast } from './store';
import { TasksView } from './TasksView';
import { WEDDING_DAYS, dayParts, defaultDay, formatDay, venueNow } from './time';
import { Btn } from './ui';

const VIEWS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'day', label: 'Day', icon: CalendarDays },
  { key: 'people', label: 'People', icon: Users },
  { key: 'tasks', label: 'All tasks', icon: ListChecks },
  { key: 'puja', label: 'Packing', icon: null },
] as const;
type View = (typeof VIEWS)[number]['key'];

/** /admin?tab=schedule&view=day&day=2027-04-03 survives a reload and can be bookmarked. */
function readUrl() {
  const q = new URLSearchParams(window.location.search);
  const day = q.get('day') ?? '';
  const fallback: View = WEDDING_DAYS.includes(venueNow().date) ? 'day' : 'overview';
  return {
    view: VIEWS.find((v) => v.key === q.get('view'))?.key ?? fallback,
    day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : defaultDay(),
  };
}
const REFRESH_MS = 30000;

function ToastBar({ toast, store }: { toast: Toast; store: ScheduleStore }) {
  useEffect(() => {
    const timer = setTimeout(store.dismiss, toast.undo || toast.kind === 'error' ? 8000 : 3000);
    return () => clearTimeout(timer);
  }, [toast, store]);
  return (
    <div role={toast.kind === 'error' ? 'alert' : 'status'}
      className={cn('fixed bottom-4 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-white shadow-lg', toast.kind === 'error' ? 'bg-red-700' : 'bg-slate-900')}>
      <span>{toast.message}</span>
      {toast.undo && <button type="button" onClick={toast.undo} className="font-semibold text-gold-light underline">Undo</button>}
      <button type="button" aria-label="Dismiss" onClick={store.dismiss} className="opacity-70 hover:opacity-100"><X className="size-4" /></button>
    </div>
  );
}

function DayStrip({ day, onChange }: { day: string; onChange: (d: string) => void }) {
  const { days, tasks, conflicts } = useSchedule();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = ref.current;
    const el = strip?.querySelector<HTMLElement>('[aria-current="date"]');
    if (strip && el) strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2 });
  }, [day]);
  return (
    <div ref={ref} className="relative flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Day">
      {days.map((d) => {
        const { weekday, month, day: num } = dayParts(d);
        const open = tasks.filter((r) => r.date === d && !r.task.done);
        const clash = open.some((r) => conflicts.has(r.task.id));
        const active = d === day;
        return (
          <button key={d} type="button" aria-current={active ? 'date' : undefined} aria-label={`${formatDay(d)}, ${open.length} open tasks${timingsFor(d).length ? ', has auspicious timings' : ''}`} onClick={() => onChange(d)}
            className={cn('relative min-w-[4.25rem] flex-1 rounded-lg border px-2 py-1.5 text-center leading-tight', active ? 'border-ocean-deep bg-ocean-deep text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400')}>
            <span className={cn('block text-xs', active ? 'text-white/80' : 'text-slate-500')}>{weekday}</span>
            <span className="block text-sm font-semibold whitespace-nowrap">{month} {num}</span>
            <span className={cn('block text-[11px]', active ? 'text-white/80' : 'text-slate-500')}>{open.length ? `${open.length} to do` : ' '}</span>
            {timingsFor(d).length > 0 && <Sparkles aria-hidden className={cn('absolute top-1 left-1 size-2.5', active ? 'text-emerald-300' : 'text-emerald-600')} />}
            {clash && <span className="absolute top-1 right-1 size-2 rounded-full bg-amber-500" />}
          </button>
        );
      })}
    </div>
  );
}

function DayScreen({ day, setDay }: { day: string; setDay: (d: string) => void }) {
  const { data, tasks, conflicts, openEditor, store } = useSchedule();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [layout, setLayout] = useState<'list' | 'grid'>('list');
  const [compact, setCompact] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const set = (change: Partial<Filters>) => setFilters((f) => ({ ...f, ...change }));

  const busy = new Set([...data.events, ...tasks.map((r) => ({ date: r.date, assigneeIds: r.task.assigneeIds }))].filter((i) => i.date === day).flatMap((i) => i.assigneeIds));
  const chips = data.people.filter((p) => busy.has(p.id) || filters.personIds.includes(p.id));
  const clashes = [...data.events.filter((e) => e.date === day).map((e) => e.id), ...tasks.filter((r) => r.date === day).map((r) => r.task.id)].filter((id) => conflicts.has(id)).length;

  return (
    <div className="space-y-3">
      <DayStrip day={day} onChange={setDay} />
      <QuickAdd key={`${day}-${filters.personIds.join()}`} defaultDay={day} defaultPeople={filters.personIds} />
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <div className="flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label="Layout">
          {([['list', 'Agenda', List], ['grid', 'Side by side', Columns3]] as const).map(([key, label, Icon]) => (
            <button key={key} type="button" aria-pressed={layout === key} onClick={() => setLayout(key)}
              className={cn('flex h-8 items-center gap-1.5 rounded px-2.5 text-sm', layout === key ? 'bg-ocean-deep text-white' : 'text-slate-600')}>
              <Icon className="hidden size-4 sm:block" />{label}
            </button>
          ))}
        </div>
        <Btn className="px-2 md:hidden" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal />Filters{hasFilters(filters) && ' •'}</Btn>
        <div className={cn('order-last w-full flex-wrap items-center gap-2 md:contents', showFilters ? 'flex' : 'hidden')}>
        <div className="relative min-w-40 flex-1 sm:max-w-64">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" aria-hidden />
          <input type="search" aria-label="Search this day" placeholder="Search this day" className={cn(fieldClass, 'h-9 pl-8')} value={filters.query} onChange={(e) => set({ query: e.target.value })} />
        </div>
        <select aria-label="Show" className={cn(fieldClass, 'h-9 w-auto')} value={filters.show}
          onChange={(e) => set({ show: e.target.value === 'events' || e.target.value === 'tasks' ? e.target.value : 'all' })}>
          <option value="all">Events & tasks</option>
          <option value="events">Events only</option>
          <option value="tasks">Tasks only</option>
        </select>
        <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" checked={filters.hideDone} onChange={(e) => set({ hideDone: e.target.checked })} />Hide done</label>
        {layout === 'list' && <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" checked={compact} onChange={(e) => setCompact(e.target.checked)} />Compact</label>}
        {hasFilters(filters) && <Btn tone="ghost" onClick={() => setFilters(NO_FILTERS)}>Clear</Btn>}
        </div>
        <div className="order-last flex w-full gap-1.5 sm:order-none sm:ml-auto sm:w-auto">
        {data.events.some((e) => e.date === day) && (
          <>
            <Btn tone="ghost" className="px-2" title="Copy this day's events for a group chat" onClick={() => void copyText(dayText(day, data)).then((ok) => store.notify(ok ? 'Day copied. Paste it into your group chat.' : "Couldn't copy the day.", ok ? 'info' : 'error'))}><Copy />Copy day</Btn>
            <Btn tone="ghost" className="px-2" title="Move several events earlier or later" onClick={() => openEditor({ kind: 'shift', date: day, from: null })}><Clock />Shift</Btn>
          </>
        )}
        <Btn className="ml-auto max-sm:px-2" aria-label="Event" onClick={() => openEditor({ kind: 'event', existing: null, fields: emptyEvent(day, { assigneeIds: filters.personIds }) })}><Plus />Event</Btn>
        </div>
      </div>
      {(chips.length > 0 || clashes > 0) && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible">
          {chips.map((p) => {
            const on = filters.personIds.includes(p.id);
            return (
              <button key={p.id} type="button" aria-pressed={on} style={on ? personStyle(p.color) : undefined}
                onClick={() => set({ personIds: on ? filters.personIds.filter((id) => id !== p.id) : [...filters.personIds, p.id] })}
                className={cn('flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', on ? 'border-current' : 'border-slate-300 bg-white text-slate-700')}>
                <span className="size-2 rounded-full" style={{ backgroundColor: personStyle(p.color).color }} />{p.name}
              </button>
            );
          })}
          {clashes > 0 && <span className="flex shrink-0 items-center gap-1 text-xs font-medium whitespace-nowrap text-amber-800 max-md:order-first md:ml-auto"><AlertTriangle className="size-3.5" />{clashes} overlapping items</span>}
        </div>
      )}
      {layout === 'list'
        ? <AgendaView day={day} filters={filters} compact={compact} onClear={() => setFilters(NO_FILTERS)} />
        : <GridView day={day} filters={filters} />}
    </div>
  );
}

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ScheduleAdmin({ guests }: { guests: Guest[] }) {
  const [store] = useState(() => createScheduleStore(scheduleApi, { message: errorMessage, status: errorStatus }, adminCache));
  const { data, loadError, saving, refreshing, toast, offlineSince } = useSyncExternalStore(store.subscribe, store.getState);
  const [view, setView] = useState<View>(() => readUrl().view);
  const [day, setDay] = useState(() => readUrl().day);
  const [who, setWho] = useState('');
  const [status, setStatus] = useState<'open' | 'waiting'>('open');
  const now = useVenueClock();
  useEffect(() => {
    const q = new URLSearchParams({ tab: 'schedule', view, ...(view === 'day' ? { day } : {}) });
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${q}`);
  }, [view, day]);
  const [selected, setSelected] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ key: number; value: Editor } | null>(null);
  const [printAll, setPrintAll] = useState(false);

  useEffect(() => {
    void store.refresh();
    enableOffline();
    const tick = () => { if (document.visibilityState === 'visible') void store.refresh(true); };
    const timer = setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    window.addEventListener('offline', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('online', tick);
      window.removeEventListener('offline', tick);
    };
  }, [store]);

  const openEditor = useCallback((value: Editor) => setEditor((prev) => ({ key: (prev?.key ?? 0) + 1, value })), []);
  const guestNames = useMemo(() => [...new Set(guests.map((g) => `${g.firstName} ${g.lastName}`.trim()))].sort(), [guests]);
  const context = useMemo<ScheduleContextValue | null>(() => {
    if (!data) return null;
    const tasks = resolveAll(data);
    return {
      store, data, tasks, guestNames, openEditor, now,
      people: indexById(data.people), events: indexById(data.events),
      conflicts: findConflicts(data.events, tasks), days: allDays(data),
    };
  }, [data, store, guestNames, openEditor, now]);

  if (!context) {
    return loadError
      ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900"><p className="mb-3">{loadError}</p><Btn onClick={() => void store.refresh()}>Try again</Btn></div>
      : <p className="py-10 text-center text-slate-500" role="status">Loading schedule…</p>;
  }

  const personId = view === 'people' ? (selected && context.people.has(selected) ? selected : selected ? null : context.data.people[0]?.id) : null;
  let scope: PrintScope = { kind: 'all' };
  if (printAll) scope = { kind: 'all' };
  else if (view === 'day') scope = { kind: 'day', day };
  else if (view === 'puja') scope = { kind: 'puja' };
  else if (personId) scope = { kind: 'person', personId };

  const go = (d: Destination) => {
    if (d.view === 'day') setDay(d.day);
    if (d.view === 'people') setSelected(d.personId);
    setWho(d.view === 'tasks' ? d.who ?? '' : '');
    setStatus(d.view === 'tasks' ? d.status ?? 'open' : 'open');
    setView(d.view);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const print = (all: boolean) => {
    flushSync(() => setPrintAll(all));
    window.print();
    setPrintAll(false);
  };

  return (
    <ScheduleContext.Provider value={context}>
      <PrintView scope={scope} />
      <div className="schedule-ui space-y-4 text-slate-900 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <nav className="flex max-w-full gap-1 max-sm:w-full max-sm:justify-between overflow-x-auto rounded-lg bg-slate-200/60 p-1" aria-label="Schedule views">
            {VIEWS.map(({ key, label, icon: Icon }) => (
              <button key={key} type="button" aria-current={view === key ? 'page' : undefined} onClick={() => { setWho(''); setStatus('open'); setView(key); }}
                className={cn('flex h-8 items-center gap-1.5 rounded-md px-1.5 text-sm font-medium whitespace-nowrap sm:px-3', view === key ? 'bg-white text-ocean-deep shadow-sm' : 'text-slate-600 hover:text-slate-900')}>
                {Icon && <Icon className="hidden size-4 sm:block" />}{label}
              </button>
            ))}
          </nav>
          <span className="text-xs text-slate-500" aria-live="polite">{saving > 0 ? 'Saving…' : ''}</span>
          <div className="ml-auto flex items-center gap-1 max-sm:w-full">
            <Btn tone="ghost" className="w-9 px-0" aria-label="Refresh" title="Refresh" disabled={refreshing} onClick={() => void store.refresh()}>
              <RefreshCw className={cn(refreshing && 'animate-spin')} />
            </Btn>
            <Btn tone="ghost" className="w-9 px-0" aria-label="Export CSV" title="Export CSV" onClick={() => download('wedding-schedule.csv', toCsv(context.data))}><Download /></Btn>
            <Btn tone="ghost" className="w-9 px-0" aria-label="Recently deleted" title="Recently deleted" onClick={() => openEditor({ kind: 'deleted' })}><Trash2 /></Btn>
            <PrintMenu onPrint={print} current={view === 'day' ? 'This day' : view === 'puja' ? 'Packing list' : personId ? 'This person' : null} />
            <Btn tone="primary" className="max-sm:ml-auto" onClick={() => openEditor({ kind: 'task', existing: null, fields: emptyTask({ date: view === 'day' ? day : null, assigneeIds: personId ? [personId] : [] }) })}>
              <Plus />Task
            </Btn>
          </div>
        </div>
        {offlineSince !== null && (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            <p className="min-w-48 flex-1"><span className="font-semibold">Can't reach the server.</span> You're viewing a read-only copy saved {new Date(offlineSince).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.</p>
            <Btn disabled={refreshing} onClick={() => void store.refresh()}>{refreshing ? 'Trying…' : 'Try again'}</Btn>
          </div>
        )}
        {view === 'overview' && <OverviewView go={go} />}
        {view === 'day' && <DayScreen day={day} setDay={setDay} />}
        {view === 'people' && <PeopleView selected={selected} onSelect={setSelected} />}
        {view === 'tasks' && <TasksView initialWho={who} initialStatus={status} />}
        {view === 'puja' && <PackingView />}
        {editor && <EditorSheet key={editor.key} editor={editor.value} onClose={() => setEditor(null)} />}
        {toast && <ToastBar toast={toast} store={store} />}
      </div>
    </ScheduleContext.Provider>
  );
}

function PrintMenu({ onPrint, current }: { onPrint: (all: boolean) => void; current: string | null }) {
  const [open, setOpen] = useState(false);
  const choose = (all: boolean) => { flushSync(() => setOpen(false)); onPrint(all); };
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <Btn tone="ghost" className="w-9 px-0" aria-label="Print" title="Print" aria-expanded={open} onClick={() => (current ? setOpen(!open) : onPrint(true))}><Printer /></Btn>
      {open && (
        <div className="absolute left-0 z-30 sm:right-0 sm:left-auto mt-1 w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
          <button type="button" className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-100" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(false)}>{current}</button>
          <button type="button" className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-100" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(true)}>Entire schedule</button>
        </div>
      )}
    </div>
  );
}
