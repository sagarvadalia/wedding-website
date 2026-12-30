import { Ban, ChevronRight, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  NATURE_LABEL, crossings, describeFit, isPast, liveStatus, meaningOf, natureOf, ritualsDuring, shortTitle,
  timingRange, timingsFor, type ChoghadiyaName, type Marker, type Nature, type Timing,
} from './auspicious';
import { formatShortTime } from './time';
import type { ScheduleEvent } from './types';
import { useLiveMinute } from './useLiveMinute';

const TONE: Record<Nature, { surface: string; text: string; chip: string; line: string }> = {
  good: { surface: 'border-emerald-300 bg-emerald-50', text: 'text-emerald-900', chip: 'bg-emerald-100 text-emerald-900', line: 'bg-emerald-500' },
  avoid: { surface: 'border-dashed border-rose-300 bg-rose-50', text: 'text-rose-900', chip: 'bg-rose-100 text-rose-900', line: 'bg-rose-400' },
};

const toneOf = (name: ChoghadiyaName) => TONE[natureOf(name)];

function TimingIcon({ name, className }: { name: ChoghadiyaName; className?: string }) {
  const Icon = natureOf(name) === 'good' ? Sparkles : Ban;
  return <Icon className={cn('size-3.5 shrink-0', className)} aria-hidden />;
}

export function TimingChip({ timing, withRange = true, className }: { timing: Timing; withRange?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap', toneOf(timing.name).chip, className)}>
      <TimingIcon name={timing.name} className="size-3" />
      <span className="font-semibold">{timing.name}</span>
      <span className="sr-only">({NATURE_LABEL[natureOf(timing.name)]})</span>
      {withRange && <span className="tabular-nums max-sm:hidden">{timingRange(timing)}</span>}
    </span>
  );
}

function LiveLine({ date, now, className }: { date: string; now: number | null; className?: string }) {
  const live = now === null ? null : liveStatus(date, now);
  if (!live) return null;
  return (
    <p className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', toneOf(live.timing.name).chip, className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />{live.text}
    </p>
  );
}

function ritualSummary(t: Timing, date: string, events: ScheduleEvent[]): string {
  if (t.kind === 'change') return `After ${t.from} ends`;
  const rituals = ritualsDuring(t, date, events).map((e) => shortTitle(e.title));
  if (rituals.length === 0) return 'No rituals scheduled';
  return rituals.length === 1 ? rituals[0] : `${rituals[0]} + ${rituals.length - 1} more`;
}

/** Overview of one day's timings. */
export function TimingsPanel({ date, events, onJump, canJump }: { date: string; events: ScheduleEvent[]; onJump?: (t: Timing) => void; canJump?: (t: Timing) => boolean }) {
  const now = useLiveMinute(date);
  const timings = timingsFor(date);
  if (timings.length === 0) return null;
  const names = [...new Set(timings.flatMap((t) => (t.kind === 'change' ? [t.from, t.name] : [t.name])))];

  return (
    <section aria-label="Auspicious timings" className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="font-body text-sm font-semibold text-slate-900">Auspicious timings <span className="font-normal text-slate-500">· Choghadiya</span></h3>
        <LiveLine date={date} now={now} />
      </div>
      <ul className={cn('grid grid-cols-2 gap-2', timings.length > 2 && 'lg:grid-cols-4')}>
        {timings.map((t) => {
          const tone = toneOf(t.name);
          const active = now !== null && t.kind === 'window' && t.startMin <= now && now < t.endMin;
          const past = now !== null && isPast(t, now);
          const jumpable = onJump !== undefined && (canJump?.(t) ?? true);
          const body = (
            <>
              <span className="flex flex-wrap items-center gap-x-1.5">
                <TimingIcon name={t.name} className={tone.text} />
                <span className={cn('text-sm font-bold', tone.text)}>{t.name}</span>
                <span className={cn('text-xs', tone.text)}>{NATURE_LABEL[natureOf(t.name)]}</span>
                {active && <span className="sr-only">(happening now)</span>}
                {past && <span className="sr-only">(passed)</span>}
              </span>
              <span className="mt-0.5 block text-sm font-semibold text-slate-900 tabular-nums sm:text-base">{timingRange(t)}</span>
              <span className="flex items-center gap-1 text-xs text-slate-600">
                <span className="min-w-0 flex-1 truncate">{past ? 'Passed' : ritualSummary(t, date, events)}</span>
                {jumpable && <ChevronRight className="size-3.5 shrink-0 text-slate-400 max-sm:hidden" aria-hidden />}
              </span>
            </>
          );
          const box = cn('block h-full w-full rounded-lg border px-2.5 py-2 text-left', tone.surface, active && 'ring-2 ring-slate-900', past && 'opacity-60');
          return (
            <li key={t.id} className="min-w-0">
              {jumpable && onJump
                ? <button type="button" title="Jump to this time in the schedule" onClick={() => onJump(t)} className={cn(box, 'transition-shadow hover:shadow-md')}>{body}</button>
                : <div className={box}>{body}</div>}
            </li>
          );
        })}
      </ul>
      <details className="mt-2 text-xs text-slate-600">
        <summary className="w-fit cursor-pointer font-medium text-slate-600 hover:text-slate-900">What do these mean?</summary>
        <dl className="mt-1.5 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {names.map((n) => (
            <div key={n}><dt className={cn('inline font-semibold', toneOf(n).text)}>{n}: </dt><dd className="inline">{meaningOf(n)}</dd></div>
          ))}
        </dl>
        <p className="mt-1.5 text-slate-500">Only the timings chosen for this day are shown. All times are Cancún time.</p>
      </details>
    </section>
  );
}

/** Continuous bar beside everything that starts inside a window. */
export function TimingRail({ timing }: { timing: Timing }) {
  return (
    <span aria-hidden className={cn('absolute inset-y-0 left-0', natureOf(timing.name) === 'good' ? 'w-1 bg-emerald-500' : 'w-0 border-l-4 border-dashed border-rose-400')} />
  );
}

export function TimingMarker({ marker, grid }: { marker: Marker; grid: string }) {
  const { timing } = marker;
  const tone = toneOf(timing.name);
  if (marker.kind === 'end') {
    return (
      <div className={cn('grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 py-1 text-xs lg:gap-x-4', grid, tone.text)}>
        <span className="font-medium whitespace-nowrap tabular-nums">{formatShortTime(marker.min)}</span>
        <span className="col-start-2 col-end-[-1] flex items-center gap-2 font-medium">
          {timing.name} ends<span className={cn('h-px flex-1 opacity-40', tone.line)} />
        </span>
      </div>
    );
  }
  return (
    <div id={`timing-${timing.id}`} tabIndex={-1} className={cn('grid scroll-mt-24 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 py-1 outline-none lg:gap-x-4', grid)}>
      <p className={cn('text-sm font-semibold whitespace-nowrap tabular-nums', tone.text)}>{formatShortTime(marker.min)}</p>
      <p className={cn('col-start-2 col-end-[-1] flex flex-wrap items-center gap-x-2 rounded-md border px-2.5 py-1 text-sm', tone.surface, tone.text)}>
        <span className="inline-flex items-center gap-1.5 font-bold"><TimingIcon name={timing.name} />{timing.name} begins</span>
        <span>{NATURE_LABEL[natureOf(timing.name)]}</span>
        <span className="text-xs tabular-nums sm:ml-auto">
          {timing.kind === 'window' ? `until ${formatShortTime(timing.endMin)}` : `${timing.from} ends`}
        </span>
      </p>
    </div>
  );
}

/** Notes on a ritual that crosses into or out of a window. */
export function CrossingNotes({ event }: { event: ScheduleEvent }) {
  if (event.category !== 'Ritual') return null;
  const list = crossings(event.date, event.startMin, event.endMin);
  if (list.length === 0) return null;
  return (
    <span className="mt-0.5 flex flex-wrap gap-x-3">
      {list.map((c) => (
        <span key={c.text} className={cn('inline-flex items-center gap-1 text-xs font-medium', toneOf(c.timing.name).text)}>
          <TimingIcon name={c.timing.name} className="size-3" />{c.text}
        </span>
      ))}
    </span>
  );
}

/** One-line version for lists that span several days. */
export function TimingsStrip({ date, className }: { date: string | null; className?: string }) {
  const now = useLiveMinute(date);
  const timings = timingsFor(date);
  if (!date || timings.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)} role="group" aria-label="Auspicious timings">
      <LiveLine date={date} now={now} />
      {timings.map((t) => (
        <span key={t.id} className={cn('inline-flex flex-wrap items-center gap-x-1 rounded border px-1.5 py-0.5 text-xs leading-4', toneOf(t.name).surface, toneOf(t.name).text)}>
          <TimingIcon name={t.name} className="size-3" />
          <span className="font-semibold">{t.name}</span>
          <span className="tabular-nums">{t.kind === 'window' ? timingRange(t) : `from ${formatShortTime(t.startMin)}`}</span>
          <span className="opacity-80">· {NATURE_LABEL[natureOf(t.name)]}</span>
        </span>
      ))}
    </div>
  );
}

/** Shows how the time being edited fits, with shortcuts to start inside a good window. */
export function TimingFit({ date, start, end, onStart, collapsible }: {
  date: string | null; start: number | null; end: number | null; onStart?: (start: number) => void; collapsible?: boolean;
}) {
  const timings = timingsFor(date);
  if (timings.length === 0) return null;
  const fits = start === null ? [] : describeFit(date, start, end);
  const good = onStart ? timings.filter((t) => natureOf(t.name) === 'good') : [];

  const status = fits.length > 0 ? (
    <ul className="space-y-1">
      {fits.map((f) => (
        <li key={f.timing.id} className={cn('flex items-start gap-1.5 text-sm', toneOf(f.timing.name).text)}>
          <TimingIcon name={f.timing.name} className="mt-[3px]" />{f.text}
        </li>
      ))}
    </ul>
  ) : start !== null && <p className="text-sm text-slate-600">This time is outside the listed timings.</p>;

  const shortcuts = good.length > 0 && (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-slate-600">Start at</span>
      {good.map((t) => (
        <button key={t.id} type="button" aria-pressed={start === t.startMin} onClick={() => onStart?.(t.startMin)}
          className={cn('rounded-full border px-2.5 py-0.5 text-xs tabular-nums', start === t.startMin ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-50')}>
          {t.name} · {formatShortTime(t.startMin)}
        </button>
      ))}
    </div>
  );

  if (collapsible) {
    return (
      <div className="space-y-1.5">
        {fits.length > 0 && <div aria-live="polite">{status}</div>}
        {shortcuts && (
          <details>
            <summary className="w-fit cursor-pointer text-xs font-medium text-emerald-900">Use an auspicious time</summary>
            <div className="mt-1.5">{shortcuts}</div>
          </details>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
      <p className="text-xs font-semibold text-slate-700">Auspicious timings</p>
      <div aria-live="polite">{status}</div>
      {shortcuts}
    </div>
  );
}
