import { useState } from 'react';
import { Clock } from 'lucide-react';
import { useSchedule } from './context';
import { eventFields } from './model';
import { liveView } from './planning';
import { TaskRow } from './rows';
import { formatDuration, formatRange, formatShortTime } from './time';
import type { ScheduleEvent } from './types';
import { Btn } from './ui';

function Entry({ label, event, detail }: { label: string; event: ScheduleEvent; detail: string }) {
  const { openEditor } = useSchedule();
  return (
    <button type="button" onClick={() => openEditor({ kind: 'event', existing: event, fields: eventFields(event) })} className="block w-full rounded-md text-left hover:bg-white/5">
      <span className="block text-xs font-semibold tracking-wide text-gold-light uppercase">{label} · {detail}</span>
      <span className="block text-base font-semibold break-words">{event.title}</span>
      <span className="block text-sm text-white/75">{formatRange(event.startMin, event.endMin)}{event.location && ` · ${event.location}`}</span>
    </button>
  );
}

/** What's happening now, what's next, and what needs doing in the next hour. */
export function LiveCard({ day, onJump, jumpLabel = 'Go to now in the schedule' }: { day: string; onJump?: () => void; jumpLabel?: string }) {
  const { data, tasks, now, openEditor } = useSchedule();
  const [all, setAll] = useState(false);
  const { min, current, next, late, soon } = liveView(day, data.events, tasks, now);
  if (current.length === 0 && !next && late.length === 0 && soon.length === 0) return null;
  const todo = [...late, ...soon];
  const shown = all ? todo : todo.slice(0, 4);
  const anchor = next ?? current[0];

  return (
    <section aria-label="Right now" className="overflow-hidden rounded-xl bg-ocean-deep text-white">
      <div className="grid gap-3 p-4 md:grid-cols-2">
        <div className="space-y-2">
          {current.map((e) => <Entry key={e.id} label="Now" event={e} detail={`${formatDuration(e.endMin - min)} left`} />)}
          {current.length === 0 && <p className="text-sm text-white/75">{next ? `Nothing scheduled until ${formatShortTime(next.startMin)}.` : "That's everything scheduled today."}</p>}
        </div>
        {next && <Entry label="Next" event={next} detail={`in ${formatDuration(next.startMin - min)}`} />}
        <div className="flex flex-wrap gap-2 md:col-span-2">
          {anchor && <Btn className="border-white/30 bg-white/10 text-white hover:bg-white/20" onClick={() => openEditor({ kind: 'shift', date: day, from: anchor.startMin })}><Clock />Running late?</Btn>}
          {onJump && <Btn tone="ghost" className="text-white hover:bg-white/10 hover:text-white" onClick={onJump}>{jumpLabel}</Btn>}
        </div>
      </div>
      {todo.length > 0 && (
        <div className="bg-white p-2 text-slate-900">
          <p className="px-2 pt-1 pb-0.5 text-xs font-semibold text-slate-600">
            {[late.length && `${late.length} overdue`, soon.length && `${soon.length} due within the hour`].filter(Boolean).join(' · ')}
          </p>
          {shown.map((r) => <TaskRow key={r.task.id} r={r} />)}
          {todo.length > shown.length && <button type="button" onClick={() => setAll(true)} className="px-2 py-1 text-xs font-medium text-ocean-deep hover:underline">Show {todo.length - shown.length} more</button>}
        </div>
      )}
    </section>
  );
}
