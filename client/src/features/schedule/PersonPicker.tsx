import { useId, useState, type KeyboardEvent } from 'react';
import { Plus, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSchedule } from './context';
import { PersonChip } from './ui';

interface Option { key: string; label: string; personId: string | null; hint: string }

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export function PersonPicker({ value, onChange, inputId, placeholder = 'Add people', className }: {
  value: string[];
  onChange: (ids: string[]) => void;
  inputId?: string;
  placeholder?: string;
  className?: string;
}) {
  const { data, people, guestNames, store } = useSchedule();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [navigated, setNavigated] = useState(false);

  const q = norm(query);
  const known = new Set(data.people.map((p) => norm(p.name)));
  const existing: Option[] = data.people
    .filter((p) => !value.includes(p.id) && norm(p.name).includes(q))
    .map((p) => ({ key: p.id, label: p.name, personId: p.id, hint: '' }));
  const guests: Option[] = q
    ? guestNames.filter((n) => !known.has(norm(n)) && norm(n).includes(q)).slice(0, 5)
      .map((n) => ({ key: `g:${n}`, label: n, personId: null, hint: 'Guest list' }))
    : [];
  const exact = known.has(q) || guests.some((g) => norm(g.label) === q);
  const create: Option[] = q && !exact ? [{ key: 'new', label: query.trim(), personId: null, hint: 'new' }] : [];
  const options = [...existing, ...guests, ...create];
  const index = Math.min(active, options.length - 1);

  async function choose(option: Option) {
    if (busy) return;
    setQuery('');
    setActive(0);
    setNavigated(false);
    if (option.personId) {
      onChange([...value, option.personId]);
      return;
    }
    setBusy(true);
    try {
      const person = await store.addPerson(option.label);
      if (!value.includes(person.id)) onChange([...value, person.id]);
    } catch (err) {
      setQuery(option.label);
      store.notify(err instanceof Error ? err.message : "Couldn't add that person.", 'error');
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (options.length) setActive((index + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
    } else if (e.key === 'Enter') {
      if (open && options[index] && (q || navigated)) {
        e.preventDefault();
        void choose(options[index]);
      } else if (q) e.preventDefault();
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Backspace' && !query && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  const expanded = open && options.length > 0;
  return (
    <div className={cn('relative', className)}>
      <div className="flex min-h-10 flex-wrap items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 focus-within:border-ocean-caribbean focus-within:ring-2 focus-within:ring-ocean-caribbean/30">
        {value.length === 0 && <UserRound className="size-4 shrink-0 text-slate-400" aria-hidden />}
        {value.map((id) => {
          const p = people.get(id);
          return p ? <PersonChip key={id} person={p} onRemove={() => onChange(value.filter((v) => v !== id))} /> : null;
        })}
        <input
          id={inputId}
          role="combobox"
          aria-label={inputId ? undefined : 'People'}
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded ? `${listId}-${index}` : undefined}
          autoComplete="off"
          readOnly={busy}
          value={query}
          maxLength={80}
          placeholder={busy ? 'Adding…' : value.length ? '' : placeholder}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            setNavigated(false);
            // Don't silently drop a typed name when moving on to Save.
            if (q && !busy) {
              const match = existing.find((o) => norm(o.label) === q) ?? (existing.length === 1 ? existing[0] : undefined);
              if (match) void choose(match);
              else if (value.some((id) => norm(people.get(id)?.name ?? '') === q)) setQuery('');
            }
          }}
          onKeyDown={(e) => { if (e.key.startsWith('Arrow')) setNavigated(true); onKeyDown(e); }}
          className="h-7 min-w-20 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-slate-400 focus-visible:outline-none sm:text-sm"
        />
      </div>
      {expanded && (
        <ul id={listId} role="listbox" className="absolute top-full left-0 z-30 mt-1 max-h-60 w-full min-w-56 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {options.map((o, i) => (
            <li
              key={o.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === index}
              onMouseDown={(e) => { e.preventDefault(); void choose(o); }}
              onMouseEnter={() => setActive(i)}
              className={cn('flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm', i === index && 'bg-ocean-mist')}
            >
              {o.hint === 'new' ? (
                <span className="flex items-center gap-1.5 font-medium text-ocean-deep"><Plus className="size-4" />Add “{o.label}”</span>
              ) : (
                <>
                  <span>{o.label}</span>
                  {o.hint && <span className="text-xs text-slate-500">{o.hint}</span>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
