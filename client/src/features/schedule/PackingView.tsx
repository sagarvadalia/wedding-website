import { useState, type FormEvent } from 'react';
import { Copy, Luggage, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { copyText, fieldClass, useSchedule } from './context';
import { pujaText } from './export';
import { groupByBag, packingLists } from './planning';
import { PUJA_LISTS, isPujaList, type PujaItem } from './types';
import { Btn, CheckCircle, Empty, PersonSelect, ProgressBar } from './ui';

type Stage = 'priestConfirmed' | 'packed';
const STAGES: { key: Stage; label: string; word: string }[] = [
  { key: 'priestConfirmed', label: '1. Confirm with priest', word: 'confirmed' },
  { key: 'packed', label: '2. Pack', word: 'packed' },
];

function ItemRow({ item, stage, detail }: { item: PujaItem; stage: Stage; detail?: string }) {
  const { store, data, openEditor } = useSchedule();
  const on = item[stage];
  return (
    <li className="group flex min-h-9 items-center gap-3 rounded px-1 py-0.5 hover:bg-slate-50">
      <CheckCircle checked={on} label={item.item} onToggle={() => store.updatePuja(item, stage === 'packed' ? { packed: !item.packed } : { priestConfirmed: !item.priestConfirmed })} />
      <button type="button" title="Edit item" onClick={() => openEditor({ kind: 'item', item })} className="min-w-0 flex-1 py-1 text-left text-sm break-words">
        <span className={cn(on && 'text-slate-400 line-through')}>{item.item}</span>
        {detail && <span className="block text-xs text-slate-500">{detail}</span>}
      </button>
      {stage === 'packed' && data.people.length > 0 && (
        <PersonSelect allowNone label={`Who brings ${item.item}`} placeholder="Who?" value={item.ownerId ?? ''}
          className={cn('h-7 max-w-28 text-xs', !item.ownerId && 'border-dashed text-slate-500')} onPick={(id) => store.updatePuja(item, { ownerId: id || null })} />
      )}
      <button type="button" aria-label={`Delete ${item.item}`} onClick={() => store.deletePuja(item)}
        className="rounded p-1.5 text-slate-400 hover:text-red-700 focus:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100">
        <Trash2 className="size-4" />
      </button>
    </li>
  );
}

function CardHead({ title, items, stage }: { title: string; items: PujaItem[]; stage: Stage }) {
  const done = items.filter((i) => i[stage]).length;
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 font-body text-base font-semibold break-words">{title}</h3>
        <span className="shrink-0 text-sm text-slate-500">{done}/{items.length} {STAGES.find((s) => s.key === stage)?.word}</span>
      </div>
      <ProgressBar done={done} total={items.length} />
    </>
  );
}

const cardClass = 'min-w-0 space-y-3 self-start rounded-xl border border-slate-200 bg-white p-4';

function BagAll({ list, count }: { list: string; count: number }) {
  const { store } = useSchedule();
  const [bag, setBag] = useState<string | null>(null);
  if (bag === null) {
    return <button type="button" onClick={() => setBag('')} className="flex items-center gap-1.5 text-sm text-slate-600 hover:underline"><Luggage className="size-4" aria-hidden />Put {count} items in one bag</button>;
  }
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (bag.trim()) { void store.bagPuja(list, bag.trim()); setBag(null); } }}>
      <input autoFocus aria-label={`Bag for ${list}`} list="known-bags" placeholder="Bag name" maxLength={80} className={cn(fieldClass, 'h-9')} value={bag}
        onChange={(e) => setBag(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setBag(null); }} />
      <Btn type="submit" disabled={!bag.trim()}>Set</Btn>
      <Btn tone="ghost" onClick={() => setBag(null)}>Cancel</Btn>
    </form>
  );
}

function ListCard({ list, stage, hideDone }: { list: string; stage: Stage; hideDone: boolean }) {
  const { data, store } = useSchedule();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const items = data.pujaItems.filter((i) => i.list === list);
  const orphans = items.filter((i) => !i.ownerId).length;
  const unbagged = items.filter((i) => !i.bag).length;

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    // A list carried by one person, or packed in one bag, keeps that for new items.
    const shared = <K extends 'ownerId' | 'bag'>(k: K) => (items.length > 0 && items.every((i) => i[k] === items[0][k]) ? items[0][k] : undefined);
    const extra = isPujaList(list) ? undefined : { ownerId: shared('ownerId'), bag: shared('bag') };
    if (await store.addPuja(list, text.trim(), extra)) setText('');
    setBusy(false);
  }

  return (
    <section className={cardClass} aria-label={list}>
      <CardHead title={list} items={items} stage={stage} />
      {stage === 'packed' && orphans > 1 && data.people.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          Who's bringing the {orphans === items.length ? 'list' : `other ${orphans}`}?
          <PersonSelect label={`Assign all ${list} items`} placeholder="Choose someone…" onPick={(id) => void store.assignPuja(list, id)} />
        </div>
      )}
      {stage === 'packed' && unbagged > 1 && <BagAll list={list} count={unbagged} />}
      <ul>
        {items.filter((item) => !(hideDone && item[stage])).map((item) => <ItemRow key={item.id} item={item} stage={stage} detail={stage === 'packed' ? item.bag : undefined} />)}
      </ul>
      <form onSubmit={(e) => void add(e)} className="flex gap-2">
        <input aria-label={`Add ${list} item`} placeholder={`Add ${list} item`} maxLength={300} className={fieldClass} value={text} onChange={(e) => setText(e.target.value)} />
        <Btn type="submit" className="h-10" disabled={!text.trim() || busy}>Add</Btn>
      </form>
    </section>
  );
}

export function PackingView() {
  const { data, store, openEditor } = useSchedule();
  const [stage, setStage] = useState<Stage>(() => {
    const puja = data.pujaItems.filter((i) => isPujaList(i.list));
    return puja.length > 0 && puja.every((i) => i.priestConfirmed) ? 'packed' : 'priestConfirmed';
  });
  const [hideDone, setHideDone] = useState(false);
  const [byBag, setByBag] = useState(false);
  const custom = packingLists(data.pujaItems).filter((l) => !isPujaList(l));
  const bags = [...new Set(data.pujaItems.map((i) => i.bag).filter(Boolean))].sort();
  const copy = async () => {
    if (await copyText(pujaText(data))) store.notify('Packing list copied');
    else store.notify("Couldn't copy the list.", 'error');
  };
  return (
    <div className="space-y-6">
      <datalist id="known-bags">{bags.map((b) => <option key={b} value={b} />)}</datalist>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <Btn tone="primary" onClick={() => openEditor({ kind: 'packingList' })}><Plus />New list</Btn>
          <select aria-label="Group items" className={cn(fieldClass, 'h-9 w-auto')} value={byBag ? 'bag' : 'list'} onChange={(e) => setByBag(e.target.value === 'bag')}>
            <option value="list">Group by list</option>
            <option value="bag">Group by bag</option>
          </select>
          <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />Hide checked</label>
          <Btn className="sm:ml-auto" onClick={() => void copy()}><Copy />Copy as text</Btn>
        </div>
        <p className="text-sm text-slate-600">Tap an item to change its name, who brings it, or which bag it goes in.{data.people.length === 0 && ' Add people in the People tab to choose who brings each item.'}</p>
      </div>

      {byBag ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {groupByBag(data.pujaItems).map((g) => (
            <section key={g.bag} aria-label={g.bag} className={cardClass}>
              <CardHead title={g.bag} items={g.items} stage="packed" />
              <ul>{g.items.filter((i) => !(hideDone && i.packed)).map((i) => <ItemRow key={i.id} item={i} stage="packed" detail={i.list} />)}</ul>
            </section>
          ))}
        </div>
      ) : (
        <>
          {custom.length === 0
            ? <Empty title="Keep track of everything you're bringing">Create a list for decor, welcome bags, outfits, or anything else.</Empty>
            : <div className="grid gap-4 lg:grid-cols-2">{custom.map((list) => <ListCard key={list} list={list} stage="packed" hideDone={hideDone} />)}</div>}

          <section className="space-y-4 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-body text-lg font-semibold text-ocean-deep">Puja items</h2>
              <div className="flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label="Step">
                {STAGES.map((s) => (
                  <button key={s.key} type="button" aria-pressed={stage === s.key} onClick={() => setStage(s.key)}
                    className={cn('h-8 rounded px-3 text-sm', stage === s.key ? 'bg-ocean-deep text-white' : 'text-slate-600')}>{s.label}</button>
                ))}
              </div>
            </div>
            <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p className="font-semibold">⚠️ Triple check with the priest</p>
              <p>From Dad, Dec 28 2026. Most Graha Shanti items are reused the next day. Check each item off only once the priest confirms it.</p>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {PUJA_LISTS.map((list) => <ListCard key={list} list={list} stage={stage} hideDone={hideDone} />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
