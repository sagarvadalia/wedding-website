import { useRef, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { adminApi, type Guest } from '@/lib/api';
import { cn } from '@/lib/utils';
import { fieldClass } from '@/features/schedule/context';
import { Btn, Empty } from '@/features/schedule/ui';
import { byParty, byTable, guestName, seatable, seatingCsv, seatsFor, tableLabel, tableOf } from './seating';

function TableInput({ value, label, placeholder = 'Table', onSave }: { value: string; label: string; placeholder?: string; onSave: (t: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft.trim() !== value) onSave(draft.trim());
    setDraft(null);
  };
  return (
    <input aria-label={label} placeholder={placeholder} maxLength={40} value={draft ?? value}
      className={cn(fieldClass, 'h-9 w-28 shrink-0')}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(null);
      }} />
  );
}

function GuestRow({ g, onSave }: { g: Guest; onSave: (ids: string[], t: string) => void }) {
  const diet = [g.dietaryRestrictions, g.plusOne?.name && g.plusOne.dietaryRestrictions && `${g.plusOne.name}: ${g.plusOne.dietaryRestrictions}`].filter(Boolean).join(' · ');
  return (
    <li className="flex items-center justify-between gap-3 py-1.5">
      <span className="min-w-0 text-sm break-words">
        {guestName(g)}{g.plusOne?.name && ` + ${g.plusOne.name}`}
        {g.rsvpStatus !== 'confirmed' && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-900">{g.rsvpStatus}</span>}
        {diet && <span className="block text-xs text-slate-500">{diet}</span>}
      </span>
      <TableInput value={tableOf(g)} label={`Table for ${guestName(g)}`} onSave={(t) => onSave([g._id], t)} />
    </li>
  );
}

const card = 'min-w-0 self-start rounded-xl border border-slate-200 bg-white p-4';

export function SeatingAdmin({ guests, loading, onChange }: { guests: Guest[]; loading: boolean; onChange: (ids: string[], table: string) => void }) {
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'party' | 'table'>('party');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const [error, setError] = useState('');
  const saves = useRef(new Map<string, number>());
  const pending = useRef(Promise.resolve());

  const pool = seatable(guests, everyone);
  const seated = pool.filter((g) => tableOf(g));
  const tables = byTable(seated);
  const q = query.trim().toLowerCase();
  const shown = pool.filter((g) => !(onlyOpen && tableOf(g))
    && (!q || [guestName(g), g.groupName, g.plusOne?.name, g.dietaryRestrictions, tableOf(g) && tableLabel(tableOf(g))].join(' ').toLowerCase().includes(q)));

  const save = (ids: string[], table: string) => {
    const before = guests.filter((g) => ids.includes(g._id)).map((g) => [g._id, tableOf(g)] as const);
    const tickets = ids.map((id) => {
      const ticket = (saves.current.get(id) ?? 0) + 1;
      saves.current.set(id, ticket);
      return [id, ticket] as const;
    });
    setError('');
    onChange(ids, table);
    // Saves run one after another so an earlier request cannot finish last and overwrite a newer table.
    pending.current = pending.current.then(async () => {
      try {
        await adminApi.setTable(ids, table);
      } catch {
        // A newer save for the same guest wins, so a failed save must not undo it.
        for (const [id, ticket] of tickets) {
          const previous = before.find(([savedId]) => savedId === id)?.[1];
          if (previous !== undefined && saves.current.get(id) === ticket) onChange([id], previous);
        }
        setError("That table assignment didn't save. Check your connection and try again.");
      }
    });
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF', seatingCsv(pool)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'seating-by-table.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const rows = (list: Guest[]) => <ul className="divide-y divide-slate-100">{list.map((g) => <GuestRow key={g._id} g={g} onSave={save} />)}</ul>;

  if (guests.length === 0) return <div className="schedule-ui"><Empty title={loading ? 'Loading guests…' : 'No guests to show'} /></div>;

  return (
    <div className="schedule-ui space-y-4 text-slate-900">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-body text-2xl font-semibold text-ocean-deep">Seating</h2>
          <p className="text-sm text-slate-600" aria-live="polite">{seatsFor(seated)} of {seatsFor(pool)} seated across {tables.length} {tables.length === 1 ? 'table' : 'tables'}. Changes save automatically.</p>
        </div>
        <Btn onClick={download} disabled={pool.length === 0}><Download />Export by table</Btn>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-72">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" aria-hidden />
          <input type="search" aria-label="Search guests" placeholder="Search guests" className={cn(fieldClass, 'pl-9')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Group by" className={cn(fieldClass, 'w-auto')} value={view} onChange={(e) => setView(e.target.value === 'table' ? 'table' : 'party')}>
          <option value="party">Group by party</option>
          <option value="table">Group by table</option>
        </select>
        <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />Not seated yet</label>
        <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" checked={everyone} onChange={(e) => setEveryone(e.target.checked)} />Include pending and maybe</label>
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {shown.length === 0 && <Empty title={pool.length === 0 ? 'No confirmed guests yet' : 'No guests match'} />}
      <div className="grid gap-4 lg:grid-cols-2">
        {view === 'party' ? byParty(shown).map((p) => {
          const first = tableOf(p.guests[0]);
          const same = p.guests.every((g) => tableOf(g) === first) ? first : '';
          return (
            <section key={p.id} className={card} aria-label={p.name}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <h3 className="min-w-0 font-body text-sm font-semibold break-words">{p.name} <span className="font-normal text-slate-500">· {seatsFor(p.guests)}</span></h3>
                {p.guests.length > 1 && <TableInput value={same} placeholder="Whole party" label={`Table for everyone in ${p.name}`} onSave={(t) => save(p.guests.map((g) => g._id), t)} />}
              </div>
              {rows(p.guests)}
            </section>
          );
        }) : byTable(shown).map((t) => (
          <section key={t.table} className={card}>
            <h3 className="mb-1 font-body text-sm font-semibold">{t.table ? tableLabel(t.table) : 'Not seated'} <span className="font-normal text-slate-500">· {seatsFor(t.guests)} {seatsFor(t.guests) === 1 ? 'seat' : 'seats'}</span></h3>
            {rows(t.guests)}
          </section>
        ))}
      </div>
    </div>
  );
}
