import { useState, type FormEvent } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { copyText, fieldClass, useSchedule } from './context';
import { pujaText } from './export';
import { PUJA_LISTS, type PujaItem, type PujaList } from './types';
import { Btn, CheckCircle, PersonSelect, ProgressBar } from './ui';

type Stage = 'priestConfirmed' | 'packed';
const STAGES: { key: Stage; label: string; word: string }[] = [
  { key: 'priestConfirmed', label: '1. Confirm with priest', word: 'confirmed' },
  { key: 'packed', label: '2. Pack', word: 'packed' },
];

function ItemName({ item, struck }: { item: PujaItem; struck: boolean }) {
  const { store } = useSchedule();
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <button type="button" title="Edit item" onClick={() => setDraft(item.item)} className={cn('min-w-0 flex-1 text-left text-sm break-words', struck && 'text-slate-400 line-through')}>
        {item.item}
      </button>
    );
  }
  const save = () => {
    const next = draft.trim();
    if (next && next !== item.item) store.updatePuja(item, { item: next });
    setDraft(null);
  };
  return (
    <input autoFocus aria-label="Item name" maxLength={300} className={cn(fieldClass, 'h-8 min-w-0 flex-1')} value={draft}
      onChange={(e) => setDraft(e.target.value)} onBlur={save}
      onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setDraft(null); }} />
  );
}

function PujaCard({ list, stage, hideDone }: { list: PujaList; stage: Stage; hideDone: boolean }) {
  const { data, store } = useSchedule();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const items = data.pujaItems.filter((i) => i.list === list);
  const done = items.filter((i) => i[stage]).length;
  const orphans = items.filter((i) => !i.ownerId).length;
  const word = STAGES.find((s) => s.key === stage)?.word;

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await store.addPuja(list, text.trim())) setText('');
    setBusy(false);
  }

  return (
    <section className="space-y-3 self-start rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="font-body text-base font-semibold">{list}</h3>
        <span className="text-sm text-slate-500">{done}/{items.length} {word}</span>
      </div>
      <ProgressBar done={done} total={items.length} />
      {stage === 'packed' && orphans > 1 && data.people.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          Who's bringing the {orphans === items.length ? 'list' : `other ${orphans}`}?
          <PersonSelect label={`Assign all ${list} items`} placeholder="Choose someone…" onPick={(id) => void store.assignPuja(list, id)} />
        </div>
      )}
      <ul>
        {items.filter((item) => !(hideDone && item[stage])).map((item) => (
          <li key={item.id} className="group flex min-h-9 items-center gap-3 rounded px-1 py-0.5 hover:bg-slate-50">
            <CheckCircle checked={item[stage]} label={item.item} onToggle={() => store.updatePuja(item, stage === 'packed' ? { packed: !item.packed } : { priestConfirmed: !item.priestConfirmed })} />
            <ItemName item={item} struck={item[stage]} />
            {stage === 'packed' && data.people.length > 0 && (
              <PersonSelect allowNone label={`Who brings ${item.item}`} placeholder="Who?" value={item.ownerId ?? ''}
                className={cn('h-7 max-w-28 text-xs', !item.ownerId && 'border-dashed text-slate-500')} onPick={(id) => store.updatePuja(item, { ownerId: id || null })} />
            )}
            <button type="button" aria-label={`Delete ${item.item}`} onClick={() => store.deletePuja(item)}
              className="rounded p-1.5 text-slate-400 hover:text-red-700 focus:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => void add(e)} className="flex gap-2">
        <input aria-label={`Add ${list} item`} placeholder={`Add ${list} item`} maxLength={300} className={fieldClass} value={text} onChange={(e) => setText(e.target.value)} />
        <Btn type="submit" className="h-10" disabled={!text.trim() || busy}>Add</Btn>
      </form>
    </section>
  );
}

export function PujaView() {
  const { data, store } = useSchedule();
  const [stage, setStage] = useState<Stage>(() => (data.pujaItems.length > 0 && data.pujaItems.every((i) => i.priestConfirmed) ? 'packed' : 'priestConfirmed'));
  const [hideDone, setHideDone] = useState(false);
  const copy = async () => {
    if (await copyText(pujaText(data))) store.notify('Puja list copied');
    else store.notify("Couldn't copy the list.", 'error');
  };
  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <p className="font-semibold">⚠️ Triple check with the priest</p>
        <p>From Dad, Dec 28 2026. Most Graha Shanti items are reused the next day. Check each item off only once the priest confirms it.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label="Step">
          {STAGES.map((s) => (
            <button key={s.key} type="button" aria-pressed={stage === s.key} onClick={() => setStage(s.key)}
              className={cn('h-8 rounded px-3 text-sm', stage === s.key ? 'bg-ocean-deep text-white' : 'text-slate-600')}>{s.label}</button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />Hide checked</label>
        <Btn className="sm:ml-auto" onClick={() => void copy()}><Copy />Copy list as text</Btn>
      </div>
      {stage === 'packed' && data.people.length === 0 && <p className="text-sm text-slate-600">Add people in the People tab to choose who brings each item.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {PUJA_LISTS.map((list) => <PujaCard key={list} list={list} stage={stage} hideDone={hideDone} />)}
      </div>
    </div>
  );
}
