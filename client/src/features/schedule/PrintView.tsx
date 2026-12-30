import { NATURE_LABEL, crossings, natureOf, timingRange, timingsFor } from './auspicious';
import { useSchedule } from './context';
import { groupByDay, itemsFor, type Item } from './model';
import { packingLists } from './planning';
import { formatDay, formatRange } from './time';
import { isPujaList } from './types';

export type PrintScope = { kind: 'day'; day: string } | { kind: 'all' } | { kind: 'person'; personId: string } | { kind: 'puja' };

export function PrintView({ scope }: { scope: PrintScope }) {
  const { data, tasks, people } = useSchedule();
  const names = (ids: string[]) => ids.map((id) => people.get(id)?.name).filter(Boolean).join(', ');

  if (scope.kind === 'puja') {
    return (
      <div className="hidden text-sm text-black print:block">
        <h1 className="mb-4 text-2xl">Packing list</h1>
        {packingLists(data.pujaItems).filter((list) => data.pujaItems.some((i) => i.list === list)).map((list) => (
          <section key={list} className="mb-4">
            <h2 className="mb-1 text-lg">{list}</h2>
            <table className="w-full text-left">
              <thead><tr className="border-b border-black"><th>Item</th>{isPujaList(list) && <th className="w-24">Confirmed</th>}<th className="w-20">Packed</th><th className="w-36">Brought by</th><th className="w-36">Bag</th></tr></thead>
              <tbody>
                {data.pujaItems.filter((i) => i.list === list).map((i) => (
                  <tr key={i.id} className="border-b border-gray-300 break-inside-avoid"><td className="py-0.5">{i.item}</td>{isPujaList(list) && <td>{i.priestConfirmed ? '☑' : '☐'}</td>}<td>{i.packed ? '☑' : '☐'}</td><td>{i.ownerId && names([i.ownerId])}</td><td>{i.bag}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    );
  }

  let items: Item[];
  let title = 'Master schedule';
  if (scope.kind === 'person') {
    items = itemsFor(scope.personId, data.events, tasks);
    title = `${people.get(scope.personId)?.name ?? ''}'s schedule`;
  } else {
    items = [
      ...data.events.map((event): Item => ({ kind: 'event', id: event.id, date: event.date, startMin: event.startMin, endMin: event.endMin, event })),
      ...tasks.map((resolved): Item => ({ kind: 'task', id: resolved.task.id, date: resolved.date, startMin: resolved.startMin, endMin: resolved.endMin, resolved })),
    ];
    if (scope.kind === 'day') items = items.filter((i) => i.date === scope.day);
  }

  const contacts = data.people.filter((p) => p.phone && (scope.kind !== 'person' || p.keyContact));

  return (
    <div className="hidden text-xs text-black print:block">
      <h1 className="mb-3 text-2xl">{title}</h1>
      {contacts.length > 0 && (
        <div className="mb-4 border border-black px-2 py-1.5 break-inside-avoid">
          <p className="mb-0.5 font-bold">Contacts</p>
          <div className="grid grid-cols-2 gap-x-4">
            {contacts.map((p) => <p key={p.id}><span className="font-bold">{p.name}</span>{p.role && ` (${p.role})`} · {p.phone}</p>)}
          </div>
        </div>
      )}
      {groupByDay(items).map((g) => (
        <section key={g.date ?? 'none'} className="mb-5">
          <h2 className="mb-1 border-b-2 border-black pb-1 text-base break-after-avoid">{g.date ? formatDay(g.date, 'long') : 'No date'}</h2>
          {timingsFor(g.date).length > 0 && (
            <div className="my-2 border border-black px-2 py-1.5 break-inside-avoid">
              <p className="mb-0.5 font-bold">Auspicious timings (Choghadiya)</p>
              <div className="grid grid-cols-2 gap-x-4">
                {timingsFor(g.date).map((t) => (
                  <p key={t.id}>
                    <span className="font-bold">{timingRange(t)}</span> · {t.name} · {NATURE_LABEL[natureOf(t.name)]}{t.kind === 'change' && ` (${t.from} ends)`}
                  </p>
                ))}
              </div>
            </div>
          )}
          <table className="w-full">
            <tbody>
              {g.items.map((item) => {
                const isEvent = item.kind === 'event';
                const src = isEvent ? item.event : item.resolved.task;
                const place = isEvent ? item.event.location : item.resolved.location;
                const notes = isEvent && scope.kind === 'person' ? '' : src.notes;
                return (
                  <tr key={item.id} className="border-b border-gray-300 align-top break-inside-avoid">
                    <td className="w-28 py-1 pr-2 whitespace-nowrap">{formatRange(item.startMin, item.endMin)}</td>
                    <td className="py-1 pr-2">
                      <span className={isEvent ? 'font-bold' : ''}>{item.kind === 'task' && (item.resolved.task.done ? '☑ ' : '☐ ')}{src.title}{item.kind === 'event' && item.event.tentative && ' (to confirm)'}</span>
                      {item.kind === 'task' && item.resolved.event && ` (${item.resolved.event.title})`}
                      {item.kind === 'task' && !item.resolved.task.done && item.resolved.task.waitingOn && ` · Waiting on ${item.resolved.task.waitingOn}`}
                      {place && ` · ${place}`}
                      {item.kind === 'event' && item.event.category === 'Ritual' && crossings(item.date, item.startMin, item.endMin).map((c) => <div key={c.text} className="italic">{c.text}</div>)}
                      {notes && <div className="whitespace-pre-line text-gray-700">{notes}</div>}
                    </td>
                    <td className="w-40 py-1">{names(src.assigneeIds)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
