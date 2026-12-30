import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, Copy, Link2, Pencil, Printer, Send, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CATEGORY_STYLE, UNASSIGNED, copyText, fieldClass, shareUrl, useSchedule } from './context';
import { itineraryText } from './export';
import { eventFields, groupByDay, itemsFor, progress, type Item } from './model';
import { QuickAdd } from './QuickAddBar';
import { TaskRow } from './rows';
import { formatDay, formatRange } from './time';
import { CrossingNotes, TimingsStrip } from './Timings';
import type { Person } from './types';
import { whatsappUrl } from './planning';
import { Btn, ConflictNote, ContactLinks, Empty, LinkBtn, PersonChip, PersonSelect, ProgressBar, TentativeTag } from './ui';


function ItemRow({ item }: { item: Item }) {
  const { openEditor } = useSchedule();
  if (item.kind === 'task') return <TaskRow r={item.resolved} showPeople={item.resolved.task.assigneeIds.length > 1} quickAssign />;
  const { event } = item;
  return (
    <button type="button" onClick={() => openEditor({ kind: 'event', existing: event, fields: eventFields(event) })}
      style={{ borderColor: CATEGORY_STYLE[event.category].accent }} className="my-0.5 ml-3 block w-[calc(100%-0.75rem)] border-l-4 py-1 pl-4 text-left hover:bg-slate-50">
      <span className="block text-sm font-semibold text-slate-900">{event.title} {event.tentative && <TentativeTag />}</span>
      <span className="text-xs text-slate-500">{formatRange(event.startMin, event.endMin)} · Event{event.location && ` · ${event.location}`}</span>
      <CrossingNotes event={event} />
      <ConflictNote id={event.id} />
    </button>
  );
}

function SharePanel({ person }: { person: Person }) {
  const { store, data } = useSchedule();
  const [busy, setBusy] = useState(false);
  const link = person.shareToken ? shareUrl(person.shareToken) : null;
  const copy = async (text: string, what: string) => {
    if (await copyText(text)) store.notify(`${what} copied`);
    else store.notify("Couldn't copy automatically. Select the text and copy it.", 'error');
  };
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); await fn(); setBusy(false); };
  const itinerary = itineraryText(person, data, link ?? undefined);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">Private link</p>
          <p className="text-xs text-slate-500">
            {link ? `Anyone with this link can see and check off ${person.name}'s tasks${person.seesFullSchedule ? ' and see the full schedule' : ''}.` : `Let ${person.name} see and check off their own tasks without logging in.`}
          </p>
        </div>
        {!link && <Btn tone="primary" disabled={busy} onClick={() => void run(async () => {
          const p = await store.issueLink(person.id);
          if (p?.shareToken) await copy(shareUrl(p.shareToken), 'Link');
        })}><Link2 />Create link</Btn>}
      </div>
      {link && (
        <div className="flex flex-wrap gap-2">
          <input readOnly aria-label="Private link" value={link} onFocus={(e) => e.target.select()} className={cn(fieldClass, 'ph-no-capture h-9 min-w-48 flex-1 bg-slate-50 text-slate-600')} />
          <Btn onClick={() => void copy(link, 'Link')}><Copy />Copy link</Btn>
          <Btn tone="ghost" onClick={() => window.open(link, '_blank', 'noopener,noreferrer')}>Open</Btn>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <LinkBtn href={whatsappUrl(person.phone, itinerary)}><Send />Send on WhatsApp</LinkBtn>
        <Btn onClick={() => void copy(itinerary, 'Itinerary')}><Copy />Copy itinerary as text</Btn>
        <Btn onClick={() => window.print()}><Printer />Print</Btn>
        {link && (
          <>
            <Btn tone="ghost" disabled={busy} onClick={() => { if (window.confirm('Replace this link? The old one will stop working.')) void run(() => store.issueLink(person.id)); }}>Reset link</Btn>
            <Btn tone="danger" disabled={busy} onClick={() => { if (window.confirm(`Turn off ${person.name}'s link?`)) void run(() => store.revokeLink(person.id)); }}>Turn off</Btn>
          </>
        )}
      </div>
    </div>
  );
}

function PersonHeader({ person, onRemoved }: { person: Person; onRemoved: () => void }) {
  const { store, openEditor } = useSchedule();
  const edit = () => openEditor({ kind: 'person', person });
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-center gap-1">
        <h2 className="mr-2 font-body text-xl font-semibold break-words text-slate-900">{person.name}</h2>
        <Btn tone="ghost" className="w-8 px-0" aria-label="Edit details" title="Edit details" onClick={edit}><Pencil /></Btn>
        <Btn tone="danger" className="w-8 px-0" aria-label={`Remove ${person.name}`} onClick={() => {
          if (window.confirm(`Remove ${person.name}? Their tasks stay on the list without them, and their link stops working.`)) {
            void store.deletePerson(person.id);
            onRemoved();
          }
        }}><Trash2 /></Btn>
      </div>
      {(person.role || person.phone) && <p className="text-sm text-slate-600" data-sentry-mask>{[person.role, person.phone, person.keyContact && 'Key contact'].filter(Boolean).join(' · ')}</p>}
      {person.phone ? <ContactLinks name={person.name} phone={person.phone} />
        : <button type="button" onClick={edit} className="text-sm font-medium text-ocean-deep hover:underline">Add phone and role</button>}
    </div>
  );
}

export function PeopleView({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  const { data, tasks, people, store, conflicts } = useSchedule();
  const [name, setName] = useState('');
  const [hideDone, setHideDone] = useState(false);

  const stats = (id: string | null) => {
    const items = itemsFor(id, data.events, tasks);
    const own = items.flatMap((i) => (i.kind === 'task' ? [i.resolved.task] : []));
    const clashes = items.filter((i) => conflicts.get(i.id)?.some((c) => c.personId === id)).length;
    return { ...progress(own), events: items.length - own.length, clashes };
  };
  const unassigned = stats(null);
  const person = selected ? people.get(selected) : undefined;
  const active = person ? person.id : selected === UNASSIGNED ? UNASSIGNED : null;
  const shown = active ?? data.people[0]?.id ?? (unassigned.total ? UNASSIGNED : null);
  const current = shown ? people.get(shown) : undefined;
  const items = shown ? itemsFor(current?.id ?? null, data.events, tasks).filter((i) => !(hideDone && i.kind === 'task' && i.resolved.task.done)) : [];

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try { const p = await store.addPerson(name); setName(''); onSelect(p.id); }
    catch (err) { store.notify(err instanceof Error ? err.message : "Couldn't add that person.", 'error'); }
  }

  const entry = (id: string, label: ReactNode, s: ReturnType<typeof stats>, linked = false) => (
    <li key={id}>
      <button type="button" onClick={() => onSelect(id)} aria-current={shown === id}
        className={cn('w-full space-y-1.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50', shown === id && 'md:bg-ocean-mist md:hover:bg-ocean-mist')}>
        <span className="flex items-center justify-between gap-2">
          {label}
          <span className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
            {linked && <Link2 className="size-3.5" aria-label="Has a private link" />}
            {s.done}/{s.total}
          </span>
        </span>
        {people.get(id)?.role && <span className="block truncate text-xs text-slate-600">{people.get(id)?.role}</span>}
        {s.total > 0 && <span className="block"><ProgressBar done={s.done} total={s.total} /></span>}
        {(s.clashes > 0 || s.events > 0) && (
          <span className="block text-xs text-slate-500">
            {s.events > 0 && `${s.events} ${s.events === 1 ? 'event' : 'events'}`}
            {s.events > 0 && s.clashes > 0 && ' · '}
            {s.clashes > 0 && <span className="font-medium text-amber-800">Has overlaps</span>}
          </span>
        )}
      </button>
    </li>
  );

  return (
    <div className="grid items-start gap-4 md:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className={cn('space-y-2 rounded-xl border border-slate-200 bg-white p-2 md:sticky md:top-4', active && 'max-md:hidden')}>
        <form onSubmit={(e) => void add(e)} className="flex gap-1.5">
          <input aria-label="New person's name" placeholder="Add a person" maxLength={80} className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
          <Btn type="submit" className="h-10" disabled={!name.trim()}>Add</Btn>
        </form>
        <ul className="max-h-[65vh] space-y-0.5 overflow-y-auto">
          {data.people.map((p) => entry(p.id, <PersonChip person={p} />, stats(p.id), p.shareToken !== null))}
          {unassigned.total > 0 && entry(UNASSIGNED, <span className="text-sm text-slate-600">Unassigned</span>, unassigned)}
        </ul>
      </aside>

      <div className={cn('min-w-0 space-y-4', !active && shown && 'max-md:hidden')}>
        {active && <Btn tone="ghost" className="md:hidden" onClick={() => onSelect(null)}><ArrowLeft />Everyone</Btn>}
        {!shown && <Empty title="Add the people helping out">Each person gets their own list and an optional private link.</Empty>}
        {shown && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {current ? <PersonHeader key={current.id} person={current} onRemoved={() => onSelect(null)} /> : <h2 className="font-body text-xl font-semibold">Unassigned tasks</h2>}
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />Hide completed
              </label>
            </div>
            {current && <SharePanel key={`share-${current.id}`} person={current} />}
            {!current && data.people.length > 0 && unassigned.total - unassigned.done > 1 && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                Give all {unassigned.total - unassigned.done} open tasks to
                <PersonSelect label="Assign all open tasks" placeholder="Choose someone…" onPick={(id) => store.assign(itemsFor(null, data.events, tasks).flatMap((i) => (i.kind === 'task' && !i.resolved.task.done ? [i.id] : [])), id)} />
              </div>
            )}
            {current && data.pujaItems.some((i) => i.ownerId === current.id) && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Bringing {data.pujaItems.filter((i) => i.ownerId === current.id).length} {data.pujaItems.filter((i) => i.ownerId === current.id).length === 1 ? 'item' : 'items'} ({data.pujaItems.filter((i) => i.ownerId === current.id && i.packed).length} packed).
              </p>
            )}
            <QuickAdd key={`add-${shown}`} defaultDay={null} fixedPerson={current?.id} />
            {items.length === 0 && <Empty title="Nothing here yet" />}
            {groupByDay(items).map((g) => (
              <section key={g.date ?? 'none'}>
                <h3 className="mb-1.5 font-body text-sm font-semibold text-slate-700">{g.date ? formatDay(g.date, 'long') : 'No date'}</h3>
                <TimingsStrip date={g.date} className="mb-2" />
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-1.5">
                  {g.items.map((item) => <ItemRow key={item.id} item={item} />)}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
