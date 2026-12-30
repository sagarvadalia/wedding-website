import type { ReactNode } from 'react';
import { CalendarDays, Hourglass, ChevronDown, ChevronUp, MapPin, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CATEGORY_STYLE, useSchedule } from './context';
import { emptyTask, eventFields, taskFields, type ResolvedTask } from './model';
import { CrossingNotes } from './Timings';
import { formatDate, formatDuration, formatRange, formatShortTime } from './time';
import type { ScheduleEvent } from './types';
import { isLate, isWaiting, needsFollowUp } from './planning';
import { CheckCircle, ConflictNote, People, PersonSelect, TentativeTag } from './ui';

export function TaskRow({ r, showTime = true, showPeople = true, showEvent = true, quickAssign, className }: {
  r: ResolvedTask; showTime?: boolean; showPeople?: boolean; showEvent?: boolean; quickAssign?: boolean; className?: string;
}) {
  const { store, openEditor, now, data } = useSchedule();
  const { task } = r;
  const time = showTime && r.startMin !== null ? formatRange(r.startMin, r.endMin) : null;
  const assignable = quickAssign && !task.done && task.assigneeIds.length === 0 && data.people.length > 0;
  const unassigned = showPeople && !assignable && task.assigneeIds.length === 0;
  const late = isLate(r, task.done, now);
  const waiting = isWaiting(task);
  const hasMeta = time || late || waiting || showPeople || (showEvent && r.event) || r.location;
  return (
    <div className={cn('flex items-start gap-3 rounded-md px-2 py-1 hover:bg-slate-50', className)}>
      <div className="pt-0.5"><CheckCircle checked={task.done} label={task.title} onToggle={() => store.toggleTask(task.id)} /></div>
      <button type="button" onClick={() => openEditor({ kind: 'task', existing: task, fields: taskFields(task) })} className="min-w-0 flex-1 text-left">
        <span className="flex flex-wrap items-center gap-x-2.5">
        <span className={cn('text-sm leading-6 break-words text-slate-900', task.done && 'text-slate-400 line-through')}>{task.title}</span>
        {hasMeta && (
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
            {time && <span className="font-medium text-slate-700 tabular-nums">{time}</span>}
            {late && <span className="font-semibold text-red-700">Overdue</span>}
            {waiting && (
              <span className={cn('inline-flex items-center gap-1 rounded px-1.5 leading-5 font-medium', needsFollowUp(task, now) ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700')}>
                <Hourglass className="size-3 shrink-0" aria-hidden />Waiting on {task.waitingOn}{task.followUpDate && ` · follow up ${task.followUpDate === now.date ? 'today' : formatDate(task.followUpDate)}`}
              </span>
            )}
            {showPeople && <People ids={task.assigneeIds} />}
            {unassigned && <span className="rounded-full border border-dashed border-slate-400 px-2 text-xs leading-[18px]">Unassigned</span>}
            {showEvent && r.event && <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" aria-hidden />{r.event.title}{task.dueDate && ` (${formatDate(r.event.date)})`}</span>}
            {r.location && (task.location || showEvent) && <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{r.location}</span>}
          </span>
        )}
        </span>
        {task.notes && <span className="mt-0.5 line-clamp-2 text-xs whitespace-pre-line text-slate-500">{task.notes}</span>}
        <ConflictNote id={task.id} />
      </button>
      {assignable && <PersonSelect label={`Assign ${task.title}`} placeholder="Assign…" className="h-7 max-w-28 border-dashed text-xs" onPick={(id) => store.assign([task.id], id)} />}
    </div>
  );
}

export function EventCard({ event, contextOnly, compact, past, live, children }: { event: ScheduleEvent; contextOnly?: boolean; compact?: boolean; past?: boolean; live?: boolean; children?: ReactNode }) {
  const { store, openEditor } = useSchedule();
  const style = CATEGORY_STYLE[event.category];
  return (
    <div className={cn('group relative rounded-lg border-l-4', past && 'opacity-55 hover:opacity-100 focus-within:opacity-100', live && 'ring-2 ring-ocean-deep')} style={{ borderColor: style.accent, backgroundColor: contextOnly ? '#f8fafc' : style.tint }}>
      <button type="button" onClick={() => openEditor({ kind: 'event', existing: event, fields: eventFields(event) })}
        title={event.category} className={cn('block w-full px-3 text-left lg:[@media(hover:hover)]:pr-24', compact ? 'py-0.5' : 'py-1.5')}>
        <span className="flex flex-wrap items-baseline gap-x-2">
          {live && <span className="rounded bg-ocean-deep px-1.5 text-[11px] leading-4 font-semibold text-white">Now</span>}
          <span className={cn('text-sm font-semibold break-words', contextOnly ? 'text-slate-500' : 'text-slate-900')}>{event.title}</span>
          <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
            until {formatShortTime(event.endMin)}{!compact && ` · ${formatDuration(event.endMin - event.startMin)}`}
          </span>
          {event.tentative && <TentativeTag />}
        </span>
        <span className="sr-only">{event.category}</span>
        {!compact && (event.location || event.assigneeIds.length > 0) && (
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
            {event.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{event.location}</span>}
            <People ids={event.assigneeIds} />
          </span>
        )}
        {!compact && event.notes && <span className="mt-0.5 line-clamp-2 text-xs whitespace-pre-line text-slate-600">{event.notes}</span>}
        {!contextOnly && <CrossingNotes event={event} />}
        <ConflictNote id={event.id} />
      </button>
      <div className="absolute top-0.5 right-1 hidden items-center rounded-md border border-slate-200 bg-white shadow-sm group-focus-within:flex group-hover:flex [@media(hover:none)]:!hidden">
        <IconAction label={`Move ${event.title} 15 minutes earlier`} onClick={() => store.nudgeEvent(event.id, -15)}><ChevronUp /></IconAction>
        <IconAction label={`Move ${event.title} 15 minutes later`} onClick={() => store.nudgeEvent(event.id, 15)}><ChevronDown /></IconAction>
        <IconAction label={`Add task to ${event.title}`} onClick={() => openEditor({ kind: 'task', existing: null, fields: emptyTask({ eventId: event.id }) })}><Plus /></IconAction>
      </div>
      {children}
    </div>
  );
}

function IconAction({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-7 place-items-center rounded text-slate-600 hover:bg-slate-100 [&_svg]:size-4">
      {children}
    </button>
  );
}
