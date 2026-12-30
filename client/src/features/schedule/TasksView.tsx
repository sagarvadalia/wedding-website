import { useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { UNASSIGNED, fieldClass, useSchedule } from './context';
import { NO_FILTERS, groupByDay, progress, taskMatches, type ResolvedTask } from './model';
import { QuickAdd } from './QuickAddBar';
import { TaskRow } from './rows';
import { formatDay } from './time';
import { TimingsStrip } from './Timings';
import { isLate, isWaiting } from './planning';
import { Btn, Empty, PersonSelect } from './ui';

const STATUSES = [{ key: 'open', label: 'Open' }, { key: 'done', label: 'Done' }, { key: 'all', label: 'All' }, { key: 'late', label: 'Overdue' }, { key: 'waiting', label: 'Waiting' }, { key: 'conflicts', label: 'Overlaps' }] as const;

export function TasksView({ initialWho = '', initialStatus = 'open' }: { initialWho?: string; initialStatus?: 'open' | 'waiting' }) {
  const { data, tasks, people, days, conflicts, now, store } = useSchedule();
  const [query, setQuery] = useState('');
  const [who, setWho] = useState(initialWho);
  const [when, setWhen] = useState('');
  const [status, setStatus] = useState<(typeof STATUSES)[number]['key']>(initialStatus);
  const [groupBy, setGroupBy] = useState<'day' | 'person'>('day');

  const personId = people.has(who) ? who : null;
  const visible = tasks.filter((r) => {
    if (status === 'open' && r.task.done) return false;
    if (status === 'done' && !r.task.done) return false;
    if (status === 'late' && !isLate(r, r.task.done, now)) return false;
    if (status === 'waiting' && !isWaiting(r.task)) return false;
    if (status === 'conflicts' && !conflicts.has(r.task.id)) return false;
    if (who === UNASSIGNED && r.task.assigneeIds.length > 0) return false;
    if (when === 'none' ? r.date !== null : when && r.date !== when) return false;
    return taskMatches(r, { ...NO_FILTERS, query, personIds: personId ? [personId] : [] }, people);
  });

  const groups: { key: string; label: string; items: ResolvedTask[] }[] = groupBy === 'day'
    ? groupByDay(visible).map((g) => ({ key: g.date ?? 'none', label: g.date ? formatDay(g.date, 'long') : 'No date', items: g.items }))
    : [
      ...data.people.filter((p) => !personId || p.id === personId).map((p) => ({ key: p.id, label: p.name, items: visible.filter((r) => r.task.assigneeIds.includes(p.id)) })),
      { key: UNASSIGNED, label: 'Unassigned', items: visible.filter((r) => r.task.assigneeIds.length === 0) },
    ].filter((g) => g.items.length > 0);
  const { done, total } = progress(data.tasks);
  const defaultDay = when && when !== 'none' ? when : null;
  const orphans = visible.filter((r) => !r.task.done && r.task.assigneeIds.length === 0).map((r) => r.task.id);

  return (
    <div className="space-y-4">
      <QuickAdd key={`${personId}-${defaultDay}`} defaultDay={defaultDay} defaultPeople={personId ? [personId] : []} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" aria-hidden />
          <input type="search" aria-label="Search tasks" placeholder="Search tasks" className={cn(fieldClass, 'pl-9')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Filter by person" className={cn(fieldClass, 'w-auto')} value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="">Everyone</option>
          <option value={UNASSIGNED}>Unassigned</option>
          {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select aria-label="Filter by day" className={cn(fieldClass, 'w-auto')} value={when} onChange={(e) => setWhen(e.target.value)}>
          <option value="">Any day</option>
          <option value="none">No date</option>
          {days.map((d) => <option key={d} value={d}>{formatDay(d)}</option>)}
        </select>
        <select aria-label="Filter by status" className={cn(fieldClass, 'w-auto')} value={status} onChange={(e) => setStatus(STATUSES.find((s) => s.key === e.target.value)?.key ?? 'all')}>
          {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <select aria-label="Group by" className={cn(fieldClass, 'w-auto')} value={groupBy} onChange={(e) => setGroupBy(e.target.value === 'person' ? 'person' : 'day')}>
          <option value="day">Group by day</option>
          <option value="person">Group by person</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <p>Showing {visible.length} · {done} of {total} tasks done overall</p>
        {who === UNASSIGNED && orphans.length > 1 && data.people.length > 0 && (
          <PersonSelect label="Assign all shown tasks" placeholder={`Assign all ${orphans.length} to…`} className="max-w-52" onPick={(id) => store.assign(orphans, id)} />
        )}
      </div>

      {groups.length === 0 && (total === 0
        ? <Empty title="No tasks yet">Add your first task above.</Empty>
        : <Empty title="No tasks match these filters"><Btn className="mt-3" onClick={() => { setQuery(''); setWho(''); setWhen(''); setStatus('all'); }}>Show all tasks</Btn></Empty>)}

      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="mb-1.5 font-body text-sm font-semibold text-slate-700">{g.label} <span className="font-normal text-slate-500">{g.items.length}</span></h3>
          {groupBy === 'day' && <TimingsStrip date={g.key} className="mb-2" />}
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-1.5">
            {g.items.map((r) => (
              groupBy === 'person'
                ? <div key={r.task.id} className="flex items-start"><span className="w-24 shrink-0 pt-2 pl-2 text-xs text-slate-500">{r.date ? formatDay(r.date) : 'No date'}</span><TaskRow r={r} quickAssign className="min-w-0 flex-1" showPeople={r.task.assigneeIds.length > 1} /></div>
                : <TaskRow key={r.task.id} r={r} quickAssign />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
