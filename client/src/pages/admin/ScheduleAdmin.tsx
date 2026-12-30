import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  scheduleApi,
  type PujaItem,
  type ScheduleCategory,
  type ScheduleEvent,
  type ScheduleEventInput,
} from '@/lib/api';
import { AUSPICIOUS, CATEGORIES, CATEGORY_COLORS, SCHEDULE_DAYS, fmtMin } from '@/pages/admin/scheduleShared';

function toTimeValue(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function fromTimeValue(v: string, afterMidnight: boolean): number {
  const [h, m] = v.split(':').map(Number);
  const base = (h ?? 0) * 60 + (m ?? 0);
  return afterMidnight && base < 360 ? base + 1440 : base;
}

const emptyDraft = (date: string): ScheduleEventInput => ({
  date, startMin: 600, endMin: 660, title: '', category: 'Logistics',
  location: '', owner: '', notes: '', guestVisible: false,
});

export function ScheduleAdmin() {
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [pujaItems, setPujaItems] = useState<PujaItem[]>([]);
  const [day, setDay] = useState<string>('2027-04-03');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ScheduleEventInput | null>(null);
  const [newPuja, setNewPuja] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    scheduleApi.get()
      .then((data) => {
        if (cancelled) return;
        setEvents(data.events);
        setPujaItems(data.pujaItems);
      })
      .catch(() => { if (!cancelled) setError('Failed to load schedule. Is the server / MongoDB up?'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const dayEvents = useMemo(
    () => events.filter((e) => e.date === day).sort((a, b) => a.startMin - b.startMin),
    [events, day],
  );

  const saveDraft = async () => {
    if (!draft || !draft.title.trim()) return;
    try {
      if (editingId) {
        const updated = await scheduleApi.updateEvent(editingId, draft);
        setEvents((prev) => prev.map((e) => (e._id === editingId ? updated : e)));
      } else {
        const created = await scheduleApi.createEvent(draft);
        setEvents((prev) => [...prev, created]);
      }
      setDraft(null);
      setEditingId(null);
    } catch {
      setError('Save failed — check end time is after start.');
    }
  };

  const move = async (e: ScheduleEvent, delta: number) => {
    const updated = await scheduleApi.updateEvent(e._id, {
      startMin: e.startMin + delta,
      endMin: e.endMin + delta,
    });
    setEvents((prev) => prev.map((x) => (x._id === e._id ? updated : x)));
  };

  const remove = async (e: ScheduleEvent) => {
    if (!window.confirm(`Delete "${e.title}"?`)) return;
    await scheduleApi.deleteEvent(e._id);
    setEvents((prev) => prev.filter((x) => x._id !== e._id));
  };

  const exportCsv = () => {
    const rows = [
      ['Date', 'Start', 'End', 'Title', 'Category', 'Location', 'Owner', 'Notes', 'Guest visible'],
      ...events.map((e) => [e.date, fmtMin(e.startMin), fmtMin(e.endMin), e.title, e.category, e.location, e.owner, e.notes, String(e.guestVisible)]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wedding-schedule.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const togglePuja = async (item: PujaItem) => {
    const updated = await scheduleApi.updatePujaItem(item._id, { priestConfirmed: !item.priestConfirmed });
    setPujaItems((prev) => prev.map((x) => (x._id === item._id ? updated : x)));
  };

  const addPuja = async (list: PujaItem['list']) => {
    const text = (newPuja[list] ?? '').trim();
    if (!text) return;
    const created = await scheduleApi.createPujaItem({ list, item: text });
    setPujaItems((prev) => [...prev, created]);
    setNewPuja((prev) => ({ ...prev, [list]: '' }));
  };

  if (loading) return <p className="text-sand-dark">Loading schedule…</p>;

  return (
    <div className="space-y-6">
      {error && <p className="p-3 rounded bg-red-50 border border-red-300 text-red-900">{error}</p>}

      <div className="flex flex-wrap gap-2 items-center">
        {SCHEDULE_DAYS.map((d) => (
          <Button key={d.date} variant={day === d.date ? 'gold' : 'outline'} onClick={() => setDay(d.date)}>
            {d.label}
          </Button>
        ))}
      </div>

      {AUSPICIOUS[day] && (
        <p className="p-3 rounded bg-amber-50 border border-amber-300 text-amber-900 font-medium">
          {AUSPICIOUS[day]}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => { setEditingId(null); setDraft(emptyDraft(day)); }}>+ Add event</Button>
        <Button variant="outline" onClick={exportCsv}>Export CSV</Button>
        <Button variant="outline" onClick={() => window.print()}>Print</Button>
        <a className="underline self-center" href="/schedule" target="_blank" rel="noreferrer">
          Guest / family share view (/schedule)
        </a>
      </div>

      {draft && (
        <div className="p-4 rounded border border-sand-driftwood/40 bg-sand-light/50 grid md:grid-cols-3 gap-3">
          <div className="md:col-span-3">
            <Label>Title</Label>
            <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </div>
          <div>
            <Label>Date</Label>
            <select className="w-full border rounded p-2 bg-white" value={draft.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })}>
              {SCHEDULE_DAYS.map((d) => <option key={d.date} value={d.date}>{d.label}</option>)}
            </select>
          </div>
          <div>
            <Label>Start (15-min steps)</Label>
            <Input type="time" step={900} value={toTimeValue(draft.startMin)}
              onChange={(e) => setDraft({ ...draft, startMin: fromTimeValue(e.target.value, draft.startMin >= 1440) })} />
          </div>
          <div>
            <Label>End</Label>
            <Input type="time" step={900} value={toTimeValue(draft.endMin)}
              onChange={(e) => setDraft({ ...draft, endMin: fromTimeValue(e.target.value, draft.endMin >= 1440 || draft.startMin >= 1320) })} />
          </div>
          <div>
            <Label>Category</Label>
            <select className="w-full border rounded p-2 bg-white" value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value as ScheduleCategory })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <Label>Location</Label>
            <Input value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
          </div>
          <div>
            <Label>Owner</Label>
            <Input value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>Notes</Label>
            <Input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 self-end pb-2">
            <input type="checkbox" checked={draft.guestVisible}
              onChange={(e) => setDraft({ ...draft, guestVisible: e.target.checked })} />
            Guest visible (share view)
          </label>
          <div className="md:col-span-3 flex gap-2">
            <Button onClick={() => void saveDraft()}>{editingId ? 'Save changes' : 'Add event'}</Button>
            <Button variant="outline" onClick={() => { setDraft(null); setEditingId(null); }}>Cancel</Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {dayEvents.length === 0 && <p className="text-sand-dark">No events this day yet.</p>}
        {dayEvents.map((e) => (
          <div key={e._id} className="flex flex-wrap items-center gap-3 p-3 rounded border border-sand-driftwood/30"
            style={{ backgroundColor: CATEGORY_COLORS[e.category] }}>
            <span className="font-mono text-sm w-36 shrink-0">
              {fmtMin(e.startMin)}–{fmtMin(e.endMin)}
            </span>
            <span className="font-medium flex-1 min-w-48">
              {e.title}
              {e.guestVisible && <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-white/70">guest</span>}
              {(e.location || e.owner || e.notes) && (
                <span className="block text-sm font-normal opacity-80">
                  {[e.location, e.owner, e.notes].filter(Boolean).join(' · ')}
                </span>
              )}
            </span>
            <span className="text-xs">{e.category}</span>
            <span className="flex gap-1">
              <Button size="sm" variant="outline" title="Move 15 min earlier" onClick={() => void move(e, -15)}>↑15</Button>
              <Button size="sm" variant="outline" title="Move 15 min later" onClick={() => void move(e, 15)}>↓15</Button>
              <Button size="sm" variant="outline" onClick={() => { setEditingId(e._id); setDraft({ ...e }); }}>Edit</Button>
              <Button size="sm" variant="outline" onClick={() => void remove(e)}>Delete</Button>
            </span>
          </div>
        ))}
      </div>

      <section className="space-y-4 pt-4 border-t border-sand-driftwood/30">
        <h2 className="text-xl font-semibold">Puja items — ⚠️ TRIPLE CHECK WITH PRIEST</h2>
        <p className="text-sand-dark text-sm">
          From Dad, Dec 28 2026. Graha Shanti + Wedding lists (most items reuse next day).
          Includes bride + groom dupattas to tie the knot. Check each item off only once the priest confirms it.
        </p>
        {(['Graha Shanti', 'Wedding'] as const).map((list) => {
          const items = pujaItems.filter((i) => i.list === list);
          const done = items.filter((i) => i.priestConfirmed).length;
          return (
            <div key={list} className="p-4 rounded border border-sand-driftwood/30 bg-white/60">
              <h3 className="font-semibold mb-2">{list} ({done}/{items.length} priest-confirmed)</h3>
              <ul className="grid md:grid-cols-2 gap-x-6 gap-y-1">
                {items.map((item) => (
                  <li key={item._id} className="flex items-center gap-2">
                    <input type="checkbox" checked={item.priestConfirmed} onChange={() => void togglePuja(item)} />
                    <span className={item.priestConfirmed ? 'line-through opacity-60' : ''}>{item.item}</span>
                    <button className="text-xs underline opacity-60" aria-label={`Delete ${item.item}`}
                      onClick={() => void scheduleApi.deletePujaItem(item._id).then(() =>
                        setPujaItems((prev) => prev.filter((x) => x._id !== item._id)))}>
                      delete
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2 mt-3">
                <Input placeholder={`Add ${list} item…`} value={newPuja[list] ?? ''}
                  onChange={(e) => setNewPuja((prev) => ({ ...prev, [list]: e.target.value }))} />
                <Button variant="outline" onClick={() => void addPuja(list)}>Add</Button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
