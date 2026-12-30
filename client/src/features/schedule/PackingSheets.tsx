import { useState, type FormEvent, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fieldClass, useSchedule } from './context';
import { packingLists } from './planning';
import { listLines } from './quickAdd';
import type { PujaChange, PujaItem } from './types';
import { Btn, Field, Sheet, SheetBody } from './ui';

function BagField({ value, onChange, hint }: { value: string; onChange: (v: string) => void; hint?: string }) {
  const { data } = useSchedule();
  const known = [...new Set(data.pujaItems.map((i) => i.bag).filter(Boolean))].sort();
  return (
    <Field label="Bag or luggage" hint={hint}>
      {(id) => (
        <>
          <input id={id} list={`${id}-list`} maxLength={80} placeholder="e.g. Blue suitcase" className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)} />
          <datalist id={`${id}-list`}>{known.map((k) => <option key={k} value={k} />)}</datalist>
        </>
      )}
    </Field>
  );
}

function OwnerField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useSchedule();
  return (
    <Field label="Who's bringing it" hint={data.people.length ? "It shows up on their private link." : 'Add people in the People tab first.'}>
      {(id) => (
        <select id={id} className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Nobody yet</option>
          {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
    </Field>
  );
}

function Form({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(); }}>{children}<button type="submit" hidden /></form>;
}

export function ItemSheet({ item, onClose }: { item: PujaItem; onClose: () => void }) {
  const { store } = useSchedule();
  const [name, setName] = useState(item.item);
  const [owner, setOwner] = useState(item.ownerId ?? '');
  const [bag, setBag] = useState(item.bag);
  const change: PujaChange = {
    ...(name.trim() !== item.item ? { item: name.trim() } : {}),
    ...((owner || null) !== item.ownerId ? { ownerId: owner || null } : {}),
    ...(bag.trim() !== item.bag ? { bag: bag.trim() } : {}),
  };
  const dirty = Object.keys(change).length > 0;
  const close = () => { if (!dirty || window.confirm('Discard your unsaved changes?')) onClose(); };
  const save = () => {
    if (!name.trim()) return;
    if (dirty) store.updatePuja(item, change);
    onClose();
  };
  return (
    <Sheet title="Edit item" onClose={close}>
      <SheetBody footer={
        <div className="flex gap-1">
          <Btn tone="danger" className="px-2" aria-label="Delete" title="Delete" onClick={() => { store.deletePuja(item); onClose(); }}><Trash2 /></Btn>
          <span className="flex-1" />
          <Btn onClick={close}>Cancel</Btn>
          <Btn tone="primary" disabled={!name.trim()} onClick={save}>Save</Btn>
        </div>
      }>
        <Form onSubmit={save}>
          <Field label="Item" hint={`On the ${item.list} list.`}>
            {(id) => <input id={id} required maxLength={300} className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <OwnerField value={owner} onChange={setOwner} />
          <BagField value={bag} onChange={setBag} />
        </Form>
      </SheetBody>
    </Sheet>
  );
}

export function PackingListSheet({ onClose }: { onClose: () => void }) {
  const { store, data } = useSchedule();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [owner, setOwner] = useState('');
  const [bag, setBag] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const lines = listLines(text).slice(0, 100);
  const clean = name.trim().replace(/\s+/g, ' ');
  const existing = packingLists(data.pujaItems).find((l) => l.toLowerCase() === clean.toLowerCase());
  const ready = clean !== '' && lines.length > 0 && !saving;
  const close = () => { if (!saving && (!text.trim() || window.confirm('Discard your unsaved changes?'))) onClose(); };

  async function save() {
    if (!ready) return;
    setSaving(true);
    setFailed(false);
    for (const [i, line] of lines.entries()) {
      if (!(await store.addPuja(existing ?? clean, line.slice(0, 300), { ownerId: owner || null, bag: bag.trim() }))) {
        // Keep only what wasn't added, so trying again adds no duplicates.
        setText(lines.slice(i).join('\n'));
        setFailed(true);
        setSaving(false);
        return;
      }
    }
    onClose();
  }

  return (
    <Sheet title="New packing list" onClose={close}>
      <SheetBody footer={
        <>
          {failed && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">Some items weren't added. Try again to add the rest.</p>}
          <div className="flex justify-end gap-1">
            <Btn onClick={close}>Cancel</Btn>
            <Btn tone="primary" disabled={!ready} onClick={() => void save()}>{saving ? 'Adding…' : lines.length ? `Add ${lines.length} ${lines.length === 1 ? 'item' : 'items'}` : 'Add items'}</Btn>
          </div>
        </>
      }>
        <Form onSubmit={() => void save()}>
          <Field label="List name" hint={existing ? `These will be added to the existing ${existing} list.` : undefined}>
            {(id) => <input id={id} data-autofocus maxLength={80} placeholder="e.g. Decor, Welcome bags, Outfits" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Items, one per line">
            {(id) => <textarea id={id} rows={8} readOnly={saving} placeholder={'Dandiya sticks\nPosters\nMagnets'} className={cn(fieldClass, 'h-auto py-2')} value={text} onChange={(e) => setText(e.target.value)} />}
          </Field>
          <OwnerField value={owner} onChange={setOwner} />
          <BagField value={bag} onChange={setBag} hint="Optional. You can change this for each item later." />
        </Form>
      </SheetBody>
    </Sheet>
  );
}
