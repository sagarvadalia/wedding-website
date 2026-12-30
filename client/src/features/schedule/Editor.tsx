import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, Clock, Copy, Hourglass, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fieldClass, useSchedule, type Editor } from './context';
import { emptyTask, findConflicts, groupByDay, resolveTask, taskFields } from './model';
import { PersonPicker } from './PersonPicker';
import { SaveError, newId } from './store';
import { DAY, MAX_MINUTE, WEDDING_DAYS, addDays, formatDate, formatDay, formatRange, formatShortTime, fromTimeInput, moveStart, resolveEnd, toTimeInput } from './time';
import { TimingFit } from './Timings';
import { CATEGORIES, type EventFields, type ScheduleEvent, type ScheduleTask, type TaskFields } from './types';
import { DeletedSheet, ListSheet, PersonSheet, ShiftSheet } from './ToolSheets';
import { ItemSheet, PackingListSheet } from './PackingSheets';
import { Btn, ContactLinks, Field, Sheet } from './ui';

const DURATIONS = [15, 30, 60, 120];

function useSaver(existing: { id: string; revision: number } | null) {
  const [id] = useState(() => existing?.id ?? newId());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; stale: boolean } | null>(null);
  async function save(run: (id: string) => Promise<unknown>, after: () => void) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await run(id);
      after();
    } catch (err) {
      const status = err instanceof SaveError ? err.status : null;
      setError({ message: err instanceof Error ? err.message : "Couldn't save.", stale: status === 409 || status === 404 });
      setSaving(false);
    }
  }
  return { id, saving, error, save };
}

function ConflictPreview({ id, events, tasks }: { id: string; events: ScheduleEvent[]; tasks: ReturnType<typeof resolveTask>[] }) {
  const { people } = useSchedule();
  const list = findConflicts(events, tasks).get(id);
  if (!list?.length) return null;
  return (
    <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
      {list.slice(0, 3).map((c) => (
        <p key={`${c.personId}-${c.otherId}`} className="flex gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {people.get(c.personId)?.name} is also booked for {c.otherTitle}.
        </p>
      ))}
    </div>
  );
}

function Contacts({ ids }: { ids: string[] }) {
  const { people } = useSchedule();
  const list = ids.flatMap((id) => people.get(id) ?? []).filter((p) => p.phone);
  if (list.length === 0) return null;
  return (
    <ul className="-mt-2 space-y-1">
      {list.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-2 text-sm text-slate-600">
          <span className="min-w-0 truncate">{p.name}{p.role && <span className="text-slate-500"> · {p.role}</span>}</span>
          <ContactLinks name={p.name} phone={p.phone} compact />
        </li>
      ))}
    </ul>
  );
}

function LocationField({ value, onChange, placeholder = '' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const { data } = useSchedule();
  const known = [...new Set([...data.events, ...data.tasks].map((i) => i.location).filter(Boolean))].sort();
  return (
    <Field label="Location">
      {(fid) => (
        <>
          <input id={fid} list={`${fid}-list`} maxLength={200} className={fieldClass} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
          <datalist id={`${fid}-list`}>{known.map((k) => <option key={k} value={k} />)}</datalist>
        </>
      )}
    </Field>
  );
}

function DaySelect({ id, value, onChange, allowNone }: { id: string; value: string | null; onChange: (d: string | null) => void; allowNone?: boolean }) {
  const { days } = useSchedule();
  const [custom, setCustom] = useState(false);
  if (custom) {
    return <input id={id} type="date" className={fieldClass} value={value ?? ''} min="2026-01-01" max="2028-12-31" autoFocus
      onChange={(e) => { if (/^20\d\d-\d\d-\d\d$/.test(e.target.value)) onChange(e.target.value); }} />;
  }
  const options = value && !days.includes(value) ? [...days, value].sort() : days;
  return (
    <select id={id} className={fieldClass} value={value ?? ''}
      onChange={(e) => (e.target.value === 'other' ? setCustom(true) : onChange(e.target.value || null))}>
      {allowNone && <option value="">No date</option>}
      {options.map((d) => <option key={d} value={d}>{formatDay(d)}</option>)}
      <option value="other">Another date…</option>
    </select>
  );
}

function TimeFields({ start, end, onChange, optional, disabled }: {
  start: number | null; end: number | null; optional?: boolean; disabled?: boolean;
  onChange: (start: number | null, end: number | null) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3">
        <Field label={optional ? 'Start (optional)' : 'Start'}>
          {(id) => <input id={id} type="time" step={60} required={!optional} disabled={disabled} className={fieldClass} value={toTimeInput(start)}
            onChange={(e) => {
              const next = fromTimeInput(e.target.value);
              if (next === null && !optional) return;
              onChange(next, moveStart(start, end, next));
            }} />}
        </Field>
        <Field label={optional ? 'End (optional)' : 'End'} hint={end !== null && end >= DAY ? 'Ends the next morning' : undefined}>
          {(id) => <input id={id} type="time" step={60} required={!optional} disabled={disabled || start === null} className={fieldClass} value={toTimeInput(end)}
            onChange={(e) => {
              const next = fromTimeInput(e.target.value);
              if (next === null && !optional) return;
              onChange(start, resolveEnd(start, next));
            }} />}
        </Field>
      </div>
      {start !== null && !disabled && (
        <div className="flex flex-wrap gap-1.5" aria-label="Duration">
          {DURATIONS.filter((d) => start + d <= MAX_MINUTE).map((d) => (
            <button key={d} type="button" aria-pressed={end === start + d} onClick={() => onChange(start, start + d)}
              className={cn('rounded-full border px-2.5 py-0.5 text-xs', end === start + d ? 'border-ocean-deep bg-ocean-deep text-white' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}>
              {d < 60 ? `${d} min` : `${d / 60} hr`}
            </button>
          ))}
          {optional && <button type="button" onClick={() => onChange(null, null)} className="px-2 text-xs text-slate-500 underline">Clear time</button>}
        </div>
      )}
    </div>
  );
}

function Frame({ onSubmit, onClose, saving, error, invalid, onDelete, onDuplicate, submitLabel, children }: {
  onSubmit: () => void; onClose: () => void; saving: boolean; error: { message: string; stale: boolean } | null;
  invalid: string | null; onDelete?: () => void; onDuplicate?: () => void; submitLabel: string; children: ReactNode;
}) {
  const submit = (e: FormEvent) => { e.preventDefault(); if (!invalid) onSubmit(); };
  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-8">{children}</div>
      <div className="space-y-2 border-t border-slate-200 px-5 py-3">
        {(error || invalid) && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {error?.stale ? 'This was changed or deleted somewhere else. Close this panel to see the latest version.' : error?.message ?? invalid}
          </p>
        )}
        <div className="flex items-center gap-1">
          {onDelete && <Btn tone="danger" className="px-2" onClick={onDelete} aria-label="Delete" title="Delete"><Trash2 /></Btn>}
          {onDuplicate && <Btn tone="ghost" className="px-2" onClick={onDuplicate} aria-label="Duplicate" title="Duplicate"><Copy /></Btn>}
          <span className="flex-1" />
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn type="submit" tone="primary" disabled={saving || invalid !== null || error?.stale}>{saving ? 'Saving…' : submitLabel}</Btn>
        </div>
      </div>
    </form>
  );
}

function useGuardedClose(dirty: boolean, onClose: () => void) {
  return () => { if (!dirty || window.confirm('Discard your unsaved changes?')) onClose(); };
}

const rangeError = (start: number | null, end: number | null) => (start !== null && end !== null && end <= start ? 'End time must be after the start time.' : null);

const isFullDate = (v: string) => /^20\d\d-\d\d-\d\d$/.test(v);

/** A date input that ignores half-typed years. */
function DateInput({ id, value, onChange, clearable }: { id: string; value: string | null; onChange: (d: string | null) => void; clearable?: boolean }) {
  const [draft, setDraft] = useState(value ?? '');
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); setDraft(value ?? ''); }
  return (
    <input id={id} type="date" min="2026-01-01" max="2028-12-31" className={fieldClass} value={draft}
      onBlur={() => setDraft(value ?? '')}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        if (isFullDate(v)) onChange(v);
        else if (v === '' && clearable) onChange(null);
      }} />
  );
}

function WaitingFields({ f, set }: { f: TaskFields; set: (c: Partial<TaskFields>) => void }) {
  const { data, now } = useSchedule();
  const [open, setOpen] = useState(f.waitingOn !== '');
  const known = [...new Set([...data.tasks.map((t) => t.waitingOn), ...data.people.map((p) => p.name)].filter(Boolean))].sort();
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-sm font-medium text-ocean-deep hover:underline"><Hourglass className="size-4" aria-hidden />Waiting on someone?</button>;
  }
  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <Field label="Waiting on" hint="Who needs to get back to you before this can move forward.">
        {(fid) => (
          <>
            <input id={fid} autoFocus={!f.waitingOn} list={`${fid}-list`} maxLength={80} placeholder="e.g. Priest, planner" className={fieldClass} value={f.waitingOn}
              onChange={(e) => set({ waitingOn: e.target.value })} />
            <datalist id={`${fid}-list`}>{known.map((k) => <option key={k} value={k} />)}</datalist>
          </>
        )}
      </Field>
      <Field label="Follow up on" hint="Shows on the Overview when this day arrives.">
        {(fid) => <DateInput id={fid} clearable value={f.followUpDate} onChange={(followUpDate) => set({ followUpDate })} />}
      </Field>
      <div className="flex flex-wrap gap-1.5">
        {([['Tomorrow', 1], ['In 3 days', 3], ['In a week', 7]] as const).map(([label, n]) => (
          <button key={n} type="button" aria-pressed={f.followUpDate === addDays(now.date, n)} onClick={() => set({ followUpDate: addDays(now.date, n) })}
            className={cn('rounded-full border px-2.5 py-0.5 text-xs', f.followUpDate === addDays(now.date, n) ? 'border-ocean-deep bg-ocean-deep text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')}>{label}</button>
        ))}
        <button type="button" onClick={() => { set({ waitingOn: '', followUpDate: null }); setOpen(false); }} className="px-2 text-xs text-slate-600 underline">No longer waiting</button>
      </div>
    </div>
  );
}

type TimingMode = 'during' | 'time' | 'day';

function TaskEditor({ existing, fields, onClose }: { existing: ScheduleTask | null; fields: TaskFields; onClose: () => void }) {
  const { store, data, events, tasks, openEditor, now } = useSchedule();
  const [f, setF] = useState(fields);
  const set = (change: Partial<TaskFields>) => setF((prev) => ({ ...prev, ...change }));
  const { id, saving, error, save } = useSaver(existing);
  const close = useGuardedClose(JSON.stringify(f) !== JSON.stringify(fields), onClose);
  const event = f.eventId ? events.get(f.eventId) : undefined;
  const invalid = rangeError(f.startMin, f.endMin) ?? (!f.waitingOn.trim() && f.followUpDate ? 'Add who you are waiting on, or clear the follow-up date.' : null);
  const mode: TimingMode = f.dueDate ? 'day' : f.startMin === null ? 'during' : 'time';
  const draft = resolveTask({ ...f, id, done: existing?.done ?? false, completedBy: '', revision: 0 }, events);

  return (
    <Sheet title={existing ? 'Edit task' : 'New task'} onClose={close}>
      <Frame
        onClose={close} saving={saving} error={error} invalid={invalid}
        submitLabel={existing ? 'Save' : 'Add task'}
        onSubmit={() => void save((taskId) => (existing ? store.updateTask(taskId, existing.revision, f) : store.createTask(taskId, f)), onClose)}
        onDelete={existing ? () => { store.deleteTask(existing.id); onClose(); } : undefined}
        onDuplicate={existing ? () => openEditor({ kind: 'task', existing: null, fields: f }) : undefined}
      >
        <Field label="Task">
          {(fid) => <input id={fid} data-autofocus={existing ? undefined : true} required maxLength={200} className={fieldClass} value={f.title}
            placeholder="e.g. Create welcome gift bags" onChange={(e) => set({ title: e.target.value })} />}
        </Field>
        <Field label="Who">
          {(fid) => <PersonPicker inputId={fid} value={f.assigneeIds} onChange={(assigneeIds) => set({ assigneeIds })} placeholder="Type a name" />}
        </Field>
        <Contacts ids={f.assigneeIds} />
        <Field label="Part of an event" hint={event ? (f.dueDate ? 'Stays on its own date if the event moves.' : 'Moves automatically if the event moves.') : undefined}>
          {(fid) => (
            <select id={fid} className={fieldClass} value={f.eventId ?? ''}
              onChange={(e) => {
                const next = events.get(e.target.value);
                const keep = f.dueDate ?? (f.date && f.date < WEDDING_DAYS[0] ? f.date : null);
                if (next) set(keep ? { eventId: next.id, date: null, dueDate: keep } : { eventId: next.id, date: null, dueDate: null, startMin: null, endMin: null });
                else if (event && f.dueDate) set({ eventId: null, date: f.dueDate, dueDate: null });
                else if (event) {
                  const start = f.startMin ?? event.startMin;
                  set(start < DAY ? { eventId: null, date: event.date, startMin: start, endMin: f.startMin === null ? event.endMin : f.endMin } : { eventId: null, date: event.date, startMin: null, endMin: null });
                }
              }}>
              <option value="">None</option>
              {groupByDay(data.events).map((g) => (
                <optgroup key={g.date} label={formatDay(g.date ?? '')}>
                  {g.items.map((e) => <option key={e.id} value={e.id}>{formatShortTime(e.startMin)} · {e.title}</option>)}
                </optgroup>
              ))}
            </select>
          )}
        </Field>
        {event ? (
          <div className="space-y-3">
            <div className="flex gap-2" role="radiogroup" aria-label="Timing">
              {([['during', 'During event'], ['time', 'Different time'], ['day', 'Different day']] as const).map(([key, label]) => (
                <button key={key} type="button" role="radio" aria-checked={mode === key}
                  onClick={() => {
                    if (key === mode) return;
                    const weekBefore = addDays(event.date, -7);
                    set(key === 'during' ? { dueDate: null, startMin: null, endMin: null }
                      : key === 'time' ? { dueDate: null, startMin: event.startMin, endMin: event.endMin }
                        : { dueDate: weekBefore >= now.date ? weekBefore : event.date, startMin: null, endMin: null });
                  }}
                  className={cn('flex-1 rounded-md border px-2 py-2 text-sm', mode === key ? 'border-ocean-deep bg-ocean-mist font-medium' : 'border-slate-300')}>
                  {label}
                </button>
              ))}
            </div>
            {mode === 'during' && <p className="text-xs text-slate-500">{formatDay(event.date)}, {formatRange(event.startMin, event.endMin)}</p>}
            {mode === 'day' && (
              <>
                <Field label="Due date" hint={f.dueDate && f.dueDate > event.date ? `This is after the event on ${formatDate(event.date)}.` : `The event is on ${formatDay(event.date)}.`}>
                  {(fid) => <DateInput id={fid} value={f.dueDate} onChange={(dueDate) => dueDate && set({ dueDate })} />}
                </Field>
                <TimeFields optional start={f.startMin} end={f.endMin} onChange={(startMin, endMin) => set({ startMin, endMin })} />
              </>
            )}
            {mode === 'time' && f.startMin !== null && (
              <>
                <TimeFields start={f.startMin} end={f.endMin} onChange={(startMin, endMin) => set({ startMin, endMin })} optional />
                <div className="flex flex-wrap gap-1.5">
                  {[60, 30, 15].filter((m) => event.startMin - m >= 0).map((m) => (
                    <button key={m} type="button" onClick={() => set({ startMin: event.startMin - m, endMin: event.startMin })}
                      className="rounded-full border border-slate-300 px-2.5 py-0.5 text-xs text-slate-600 hover:bg-slate-50">{m} min before</button>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <Field label="Day">
              {(fid) => <DaySelect id={fid} allowNone value={f.date} onChange={(date) => set(date ? { date } : { date, startMin: null, endMin: null })} />}
            </Field>
            {f.date && <TimeFields optional start={f.startMin} end={f.endMin} onChange={(startMin, endMin) => set({ startMin, endMin })} />}
          </>
        )}
        {!invalid && (
          <TimingFit collapsible date={draft.date} start={draft.startMin} end={draft.endMin}
            onStart={draft.inheritsTime ? undefined : (start) => set({ startMin: start, endMin: moveStart(f.startMin, f.endMin, start) })} />
        )}
        {!invalid && <ConflictPreview id={id} events={data.events} tasks={[...tasks.filter((t) => t.task.id !== id), draft]} />}
        <LocationField value={f.location} placeholder={f.dueDate ? '' : event?.location} onChange={(location) => set({ location })} />
        <WaitingFields f={f} set={set} />
        <Field label="Notes" hint="Visible to the people assigned.">
          {(fid) => <textarea id={fid} rows={3} maxLength={2000} className={cn(fieldClass, 'h-auto py-2')} value={f.notes} onChange={(e) => set({ notes: e.target.value })} />}
        </Field>
        {existing?.done && <p className="text-sm text-emerald-700">Completed{existing.completedBy && existing.completedBy !== 'Admin' ? ` by ${existing.completedBy}` : ''}.</p>}
      </Frame>
    </Sheet>
  );
}

function EventEditor({ existing, fields, onClose }: { existing: ScheduleEvent | null; fields: EventFields; onClose: () => void }) {
  const { store, data, tasks, openEditor } = useSchedule();
  const [f, setF] = useState(fields);
  const set = (change: Partial<EventFields>) => setF((prev) => ({ ...prev, ...change }));
  const { id, saving, error, save } = useSaver(existing);
  const dirty = JSON.stringify(f) !== JSON.stringify(fields);
  const close = useGuardedClose(dirty, onClose);
  const invalid = rangeError(f.startMin, f.endMin);
  const linked = existing ? tasks.filter((t) => t.event?.id === existing.id) : [];

  return (
    <Sheet title={existing ? 'Edit event' : 'New event'} onClose={close}>
      <Frame
        onClose={close} saving={saving} error={error} invalid={invalid}
        submitLabel={existing ? 'Save' : 'Add event'}
        onSubmit={() => void save((eventId) => (existing ? store.updateEvent(eventId, existing.revision, f) : store.createEvent(eventId, f)), onClose)}
        onDelete={existing ? () => { store.deleteEvent(existing.id); onClose(); } : undefined}
        onDuplicate={existing ? () => openEditor({ kind: 'event', existing: null, fields: f }) : undefined}
      >
        <Field label="Event">
          {(fid) => <input id={fid} data-autofocus={existing ? undefined : true} required maxLength={200} className={fieldClass} value={f.title} onChange={(e) => set({ title: e.target.value })} />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Day">{(fid) => <DaySelect id={fid} value={f.date} onChange={(date) => date && set({ date })} />}</Field>
          <Field label="Category">
            {(fid) => (
              <select id={fid} className={fieldClass} value={f.category} onChange={(e) => set({ category: CATEGORIES.find((c) => c === e.target.value) ?? f.category })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            )}
          </Field>
        </div>
        <TimeFields start={f.startMin} end={f.endMin} onChange={(startMin, endMin) => startMin !== null && endMin !== null && set({ startMin, endMin })} />
        {existing && (
          <button type="button" disabled={dirty} title={dirty ? 'Save your changes first' : undefined}
            onClick={() => openEditor({ kind: 'shift', date: existing.date, from: existing.startMin })}
            className="-mt-1 flex items-center gap-1.5 text-sm font-medium text-ocean-deep hover:underline disabled:opacity-50">
            <Clock className="size-4" aria-hidden />Shift this and later events
          </button>
        )}
        {!invalid && <TimingFit date={f.date} start={f.startMin} end={f.endMin} onStart={(start) => set({ startMin: start, endMin: moveStart(f.startMin, f.endMin, start) ?? start + 60 })} />}
        <Field label="People" hint="They'll see this event on their private link.">
          {(fid) => <PersonPicker inputId={fid} value={f.assigneeIds} onChange={(assigneeIds) => set({ assigneeIds })} placeholder="Type a name" />}
        </Field>
        <Contacts ids={f.assigneeIds} />
        {!invalid && <ConflictPreview id={id} events={[...data.events.filter((e) => e.id !== id), { ...f, id, revision: 0 }]} tasks={tasks} />}
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={f.tentative} onChange={(e) => set({ tentative: e.target.checked })} />Still needs to be confirmed
        </label>
        <LocationField value={f.location} onChange={(location) => set({ location })} />
        <Field label="Admin notes" hint="Only visible to admins.">
          {(fid) => <textarea id={fid} rows={3} maxLength={2000} className={cn(fieldClass, 'h-auto py-2')} value={f.notes} onChange={(e) => set({ notes: e.target.value })} />}
        </Field>
        {existing && (
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">Tasks for this event</p>
              <Btn disabled={dirty} title={dirty ? 'Save your changes first' : undefined}
                onClick={() => openEditor({ kind: 'task', existing: null, fields: emptyTask({ eventId: existing.id }) })}><Plus />Add task</Btn>
            </div>
            {linked.map((r) => (
              <button key={r.task.id} type="button" disabled={dirty} onClick={() => openEditor({ kind: 'task', existing: r.task, fields: taskFields(r.task) })}
                className="block w-full rounded-md bg-slate-50 px-3 py-1.5 text-left text-sm hover:bg-slate-100 disabled:opacity-50">
                <span className={cn(r.task.done && 'line-through text-slate-500')}>{r.task.title}</span>
                {r.task.dueDate && <span className="ml-2 text-xs text-slate-500">Due {formatDate(r.task.dueDate)}</span>}
              </button>
            ))}
          </div>
        )}
      </Frame>
    </Sheet>
  );
}

export function EditorSheet({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  switch (editor.kind) {
    case 'task': return <TaskEditor existing={editor.existing} fields={editor.fields} onClose={onClose} />;
    case 'event': return <EventEditor existing={editor.existing} fields={editor.fields} onClose={onClose} />;
    case 'list': return <ListSheet date={editor.date} assigneeIds={editor.assigneeIds} text={editor.text} onClose={onClose} />;
    case 'shift': return <ShiftSheet date={editor.date} from={editor.from} onClose={onClose} />;
    case 'item': return <ItemSheet item={editor.item} onClose={onClose} />;
    case 'packingList': return <PackingListSheet onClose={onClose} />;
    case 'deleted': return <DeletedSheet onClose={onClose} />;
    case 'person': return <PersonSheet person={editor.person} onClose={onClose} />;
    default: {
      const never: never = editor;
      return never;
    }
  }
}
