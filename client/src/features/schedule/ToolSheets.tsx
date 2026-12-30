import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fieldClass, useSchedule } from './context';
import { emptyTask } from './model';
import { PersonPicker } from './PersonPicker';
import { planShift, toMoveSet } from './planning';
import { parseList } from './quickAdd';
import { newId } from './store';
import { WEDDING_DAYS, formatDay, formatDuration, formatRange, formatShortTime } from './time';
import type { DeletedItem, Person, PersonDetails, TaskFields } from './types';
import { Btn, Field, People, Sheet, SheetBody } from './ui';

function useSubmit(onClose: () => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    if (saving) return;
    setSaving(true);
    setError('');
    try { await fn(); onClose(); } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save.");
      setSaving(false);
    }
  };
  return { saving, error, run };
}

function Footer({ onClose, label, disabled, error, onSubmit }: { onClose: () => void; label: string; disabled: boolean; error: string; onSubmit: () => void }) {
  return (
    <>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <div className="flex justify-end gap-1">
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn tone="primary" disabled={disabled} onClick={onSubmit}>{label}</Btn>
      </div>
    </>
  );
}

const guard = (dirty: boolean, onClose: () => void) => () => { if (!dirty || window.confirm('Discard your unsaved changes?')) onClose(); };

/* ---------- Paste a list ---------- */

export function ListSheet({ date, assigneeIds, text: initial, onClose }: { date: string | null; assigneeIds: string[]; text: string; onClose: () => void }) {
  const { store, data, days } = useSchedule();
  const [text, setText] = useState(initial);
  const [who, setWho] = useState(assigneeIds);
  const [day, setDay] = useState(date);
  const ids = useRef<string[]>([]);
  const { saving, error, run } = useSubmit(onClose);
  const close = guard(text.trim() !== '' && !saving, onClose);

  const list: TaskFields[] = parseList(text, data.people, day ?? WEDDING_DAYS[0]).slice(0, 100).map((p) => {
    const when = p.date ?? day;
    return emptyTask({
      title: p.title, assigneeIds: p.assigneeIds.length ? p.assigneeIds : who, date: when,
      startMin: when ? p.startMin : null, endMin: when ? p.endMin : null,
    });
  });
  const submit = () => void run(() => store.createTasks(list.map((fields, i) => ({ id: (ids.current[i] ??= newId()), fields }))));

  return (
    <Sheet title="Add several tasks" onClose={close}>
      <SheetBody footer={<Footer onClose={close} error={error} disabled={saving || list.length === 0} onSubmit={submit}
        label={saving ? 'Adding…' : list.length ? `Add ${list.length} ${list.length === 1 ? 'task' : 'tasks'}` : 'Add tasks'} />}>
        <Field label="One task per line" hint="Paste from Notes or WhatsApp. Names, days, and times are picked up automatically.">
          {(id) => <textarea id={id} data-autofocus rows={8} readOnly={saving} className={cn(fieldClass, 'h-auto py-2')} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={'Grace make gift bags at 8pm on April 1\nConfirm DJ arrival time\nPack extension cords'} />}
        </Field>
        <Field label="Assign to" hint="Used for lines that don't name anyone.">
          {(id) => <PersonPicker inputId={id} value={who} onChange={setWho} placeholder="Type a name" />}
        </Field>
        <Field label="Day" hint="Used for lines without a day.">
          {(id) => (
            <select id={id} className={fieldClass} value={day ?? ''} onChange={(e) => setDay(e.target.value || null)}>
              <option value="">No date</option>
              {days.map((d) => <option key={d} value={d}>{formatDay(d)}</option>)}
            </select>
          )}
        </Field>
        {list.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200" aria-label="Preview">
            {list.map((t, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1.5 text-sm">
                <span className="min-w-0 flex-1 basis-40 break-words">{t.title}</span>
                {t.date && <span className="text-xs text-slate-500 tabular-nums">{formatDay(t.date)}{t.startMin !== null && ` · ${formatRange(t.startMin, t.endMin)}`}</span>}
                <People ids={t.assigneeIds} />
              </li>
            ))}
          </ul>
        )}
      </SheetBody>
    </Sheet>
  );
}

/* ---------- Shift ---------- */

const SHIFTS = [-30, -15, 10, 15, 30, 45, 60];

export function ShiftSheet({ date, from: initial, onClose }: { date: string; from: number | null; onClose: () => void }) {
  const { store, data, tasks } = useSchedule();
  const events = data.events.filter((e) => e.date === date).sort((a, b) => a.startMin - b.startMin);
  const [from, setFrom] = useState(initial ?? events[0]?.startMin ?? 0);
  const [until, setUntil] = useState<number | null>(null);
  const [delta, setDelta] = useState(15);
  const [useBuffers, setUseBuffers] = useState(true);
  const [includeTasks, setIncludeTasks] = useState(true);
  const { saving, error, run } = useSubmit(onClose);

  const rows = planShift(date, data.events, tasks, { from, until, delta, useBuffers, includeTasks });
  const invalid = rows.some((r) => r.invalid);
  const warnings = rows.filter((r) => r.warning);
  const hasBuffer = events.some((e) => e.category === 'Rest & buffer' && e.startMin >= from && (until === null || e.startMin < until));
  const amount = `${formatDuration(Math.abs(delta))} ${delta > 0 ? 'later' : 'earlier'}`;
  const count = `${rows.length} ${rows.length === 1 ? 'item' : 'items'}`;
  const starts = events.filter((e, i) => i === 0 || events[i - 1].startMin !== e.startMin);

  return (
    <Sheet title={`Shift times on ${formatDay(date)}`} onClose={onClose}>
      <SheetBody footer={<Footer onClose={onClose} disabled={saving || rows.length === 0 || invalid} label={saving ? 'Moving…' : `Move ${count}`}
        error={invalid ? 'Some items would fall outside the day. Choose a smaller shift.' : error}
        onSubmit={() => void run(() => store.move(toMoveSet(rows), `Moved ${count} ${amount}`))} />}>
        <div role="group" aria-label="How much">
          <p className="mb-1.5 text-sm font-medium text-slate-700">Move {amount}</p>
          <div className="flex flex-wrap gap-1.5">
            {SHIFTS.map((m) => (
              <button key={m} type="button" aria-pressed={delta === m} onClick={() => setDelta(m)}
                className={cn('h-9 min-w-12 rounded-md border px-2 text-sm tabular-nums', delta === m ? 'border-ocean-deep bg-ocean-deep text-white' : 'border-slate-300 text-slate-700 hover:bg-slate-50')}>
                {m > 0 ? `+${m}` : `−${-m}`}
              </button>
            ))}
          </div>
        </div>
        <Field label="Starting with">
          {(id) => (
            <select id={id} className={fieldClass} value={from} onChange={(e) => { const v = Number(e.target.value); setFrom(v); if (until !== null && until <= v) setUntil(null); }}>
              {starts.map((e) => <option key={e.id} value={e.startMin}>{formatShortTime(e.startMin)} · {e.title}</option>)}
            </select>
          )}
        </Field>
        <Field label="Stop before">
          {(id) => (
            <select id={id} className={fieldClass} value={until ?? ''} onChange={(e) => setUntil(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Don't stop (rest of the day)</option>
              {starts.filter((e) => e.startMin > from).map((e) => <option key={e.id} value={e.startMin}>{formatShortTime(e.startMin)} · {e.title}</option>)}
            </select>
          )}
        </Field>
        <div className="space-y-2 text-sm text-slate-700">
          {delta > 0 && hasBuffer && (
            <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={useBuffers} onChange={(e) => setUseBuffers(e.target.checked)} />
              <span>Use up buffer time<span className="block text-xs text-slate-500">Shortens rest and buffer blocks so later events stay on time.</span></span></label>
          )}
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={includeTasks} onChange={(e) => setIncludeTasks(e.target.checked)} />
            <span>Move standalone tasks too<span className="block text-xs text-slate-500">Tasks attached to an event always move with it.</span></span></label>
        </div>
        {warnings.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" aria-label="Warnings">
            {warnings.map((r) => <li key={r.id} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /><span><span className="font-semibold">{r.title}:</span> {r.warning}</span></li>)}
          </ul>
        )}
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200" aria-label="Preview">
          {rows.map((r) => (
            <li key={r.id} className="px-3 py-1.5 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className={cn('min-w-0 break-words', r.kind === 'event' ? 'font-medium' : 'text-slate-600')}>{r.title}</span>
                <span className="shrink-0 text-xs tabular-nums">
                  <span className="text-slate-500 line-through">{formatShortTime(r.from.start)}</span>{' '}
                  <span className={cn('font-semibold', r.invalid ? 'text-red-700' : 'text-slate-900')}>{formatRange(r.to.start, r.to.end)}</span>
                </span>
              </div>
              {r.warning && <p className="flex items-center gap-1 text-xs font-medium text-amber-800"><AlertTriangle className="size-3" aria-hidden />{r.warning}</p>}
            </li>
          ))}
          {rows.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">Nothing to move.</li>}
        </ul>
      </SheetBody>
    </Sheet>
  );
}

/* ---------- Person ---------- */

export function PersonSheet({ person, onClose }: { person: Person; onClose: () => void }) {
  const { store } = useSchedule();
  const initial: PersonDetails = { name: person.name, role: person.role, phone: person.phone, keyContact: person.keyContact, seesFullSchedule: person.seesFullSchedule };
  const [f, setF] = useState(initial);
  const set = (c: Partial<PersonDetails>) => setF((p) => ({ ...p, ...c }));
  const { saving, error, run } = useSubmit(onClose);
  const close = guard(JSON.stringify(f) !== JSON.stringify(initial), onClose);
  const submit = () => { if (f.name.trim()) void run(() => store.updatePerson(person.id, f)); };

  return (
    <Sheet title={`Edit ${person.name}`} onClose={close}>
      <SheetBody footer={<Footer onClose={close} error={error} disabled={saving || !f.name.trim()} onSubmit={submit} label={saving ? 'Saving…' : 'Save'} />}>
        <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); submit(); }}>
          <Field label="Name">{(id) => <input id={id} data-autofocus required maxLength={80} className={fieldClass} value={f.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
          <Field label="Role">{(id) => <input id={id} maxLength={80} placeholder="e.g. Photographer, Family coordinator" className={fieldClass} value={f.role} onChange={(e) => set({ role: e.target.value })} />}</Field>
          <Field label="Phone" hint="Include the country code for numbers outside the US and Canada, like +52.">
            {(id) => <input id={id} type="tel" maxLength={30} className={fieldClass} value={f.phone} onChange={(e) => set({ phone: e.target.value })} />}
          </Field>
          <label className="flex items-start gap-2 text-sm text-slate-800">
            <input type="checkbox" className="mt-1" checked={f.keyContact} onChange={(e) => set({ keyContact: e.target.checked })} />
            <span className="font-medium">Key contact<span className="block text-xs font-normal text-slate-500">Everyone with a private link sees this name, role, and number under “Who to call.”</span></span>
          </label>
          {f.keyContact && !f.phone.trim() && <p className="-mt-2 ml-5 text-xs font-medium text-amber-800">Add a phone number so this contact appears.</p>}
          <label className="flex items-start gap-2 text-sm text-slate-800">
            <input type="checkbox" className="mt-1" checked={f.seesFullSchedule} onChange={(e) => set({ seesFullSchedule: e.target.checked })} />
            <span className="font-medium">Can see the full schedule<span className="block text-xs font-normal text-slate-500">Their link shows every event. Admin notes and other people's tasks stay hidden.</span></span>
          </label>
          <button type="submit" hidden />
        </form>
      </SheetBody>
    </Sheet>
  );
}

/* ---------- Recently deleted ---------- */

export function DeletedSheet({ onClose }: { onClose: () => void }) {
  const { store } = useSchedule();
  const [items, setItems] = useState<DeletedItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let live = true;
    store.loadDeleted().then((list) => { if (live) setItems(list); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [store, tries]);

  const restore = async (item: DeletedItem) => {
    setBusy(item.id);
    if (await store.restore(item)) setItems((list) => list?.filter((i) => i.id !== item.id) ?? null);
    setBusy(null);
  };

  return (
    <Sheet title="Recently deleted" onClose={onClose}>
      <SheetBody footer={<div className="flex justify-end"><Btn onClick={onClose}>Done</Btn></div>}>
        <p className="text-sm text-slate-600">Deleted events and tasks can be brought back here. Removed people and packing items can't.</p>
        {failed && <div role="alert" className="space-y-2 text-sm text-red-800"><p>Couldn't load deleted items.</p><Btn onClick={() => { setFailed(false); setTries(tries + 1); }}>Try again</Btn></div>}
        {!failed && !items && <p role="status" className="text-sm text-slate-500">Loading…</p>}
        {items?.length === 0 && <p className="text-sm text-slate-500">Nothing has been deleted.</p>}
        {items && items.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium break-words">{i.title}</p>
                  <p className="text-xs text-slate-500">{i.kind === 'event' ? 'Event' : 'Task'}{i.date && ` · ${formatDay(i.date)}`}</p>
                  <p className="text-xs text-slate-500">Deleted {new Date(i.deletedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
                </div>
                <Btn disabled={busy !== null} aria-label={`Restore ${i.title}`} onClick={() => void restore(i)}><RotateCcw />Restore</Btn>
              </li>
            ))}
          </ul>
        )}
      </SheetBody>
    </Sheet>
  );
}
