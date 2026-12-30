import { useRef, useState, type FormEvent } from 'react';
import { ListPlus, Plus, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { fieldClass, useSchedule } from './context';
import { emptyTask } from './model';
import { PersonPicker } from './PersonPicker';
import { parseQuickAdd } from './quickAdd';
import { newId } from './store';
import { WEDDING_DAYS, formatDay, formatRange, fromTimeInput, toTimeInput } from './time';
import type { TaskFields } from './types';
import { Btn } from './ui';

/**
 * One-line task entry. People, day and time picked here stay put for the next
 * task; anything typed into the title applies to that task only.
 */
export function QuickAdd({ defaultDay, defaultPeople = [], fixedPerson }: { defaultDay: string | null; defaultPeople?: string[]; fixedPerson?: string }) {
  const { store, data, days, people, openEditor } = useSchedule();
  const wide = useMediaQuery('(min-width: 768px)');
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string[] | null>(null);
  const [day, setDay] = useState<string | null | undefined>(undefined);
  const [time, setTime] = useState<number | null>(null);
  const [literal, setLiteral] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const idRef = useRef(newId());
  const inputRef = useRef<HTMLInputElement>(null);

  const basePeople = fixedPerson ? [fixedPerson] : picked ?? defaultPeople;
  const baseDay = day === undefined ? defaultDay : day;
  const parsed = parseQuickAdd(text, data.people, baseDay ?? WEDDING_DAYS[0]);
  const detected = parsed.assigneeIds.length > 0 || parsed.date !== null || parsed.startMin !== null;
  const use = detected && !literal && parsed.title !== '';

  const startMin = use && parsed.startMin !== null ? parsed.startMin : time;
  let date = use && parsed.date ? parsed.date : baseDay;
  if (startMin !== null && date === null) date = defaultDay;
  const fields: TaskFields = emptyTask({
    title: use ? parsed.title : text.trim(),
    assigneeIds: use && parsed.assigneeIds.length ? [...new Set([...(fixedPerson ? [fixedPerson] : []), ...parsed.assigneeIds])] : basePeople,
    date,
    startMin: date ? startMin : null,
    endMin: use && date && parsed.startMin !== null ? parsed.endMin : null,
  });
  const needsDay = startMin !== null && date === null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!fields.title || saving || needsDay) return;
    setSaving(true);
    setError('');
    try {
      await store.createTask(idRef.current, fields);
      idRef.current = newId();
      setText('');
      setLiteral(false);
      const where = fields.date && fields.date !== defaultDay ? ` for ${formatDay(fields.date)}` : '';
      store.notify(`Added “${fields.title}”${where}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add that task.");
    } finally {
      setSaving(false);
      inputRef.current?.focus();
    }
  }

  const summary = [
    ...fields.assigneeIds.map((id) => people.get(id)?.name),
    fields.date ? formatDay(fields.date) : null,
    fields.startMin !== null ? formatRange(fields.startMin, fields.endMin) : null,
  ].filter(Boolean).join(' · ');

  return (
    <form onSubmit={(e) => void submit(e)} className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-[2_1_10rem] md:min-w-60 md:flex-[2_1_18rem]">
          <Plus className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" aria-hidden />
          <input ref={inputRef} aria-label="New task" maxLength={200} value={text} readOnly={saving}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text').trim();
              if (!pasted.includes('\n')) return;
              e.preventDefault();
              openEditor({ kind: 'list', date: baseDay, assigneeIds: basePeople, text: pasted });
            }}
            onChange={(e) => { setText(e.target.value); setError(''); if (!e.target.value) setLiteral(false); }}
            placeholder={!wide ? 'Add a task' : fixedPerson ? 'Add a task, e.g. Pick up flowers at 9am' : 'New task, e.g. Grace make gift bags 8pm April 1'}
            className={cn(fieldClass, 'border-transparent pl-9')} />
        </div>
        <Btn tone="ghost" className="md:hidden" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Details</Btn>
        <div className={cn('order-last w-full flex-wrap gap-2 md:contents', expanded || needsDay ? 'flex' : 'hidden')}>
        {!fixedPerson && <PersonPicker value={basePeople} onChange={setPicked} placeholder="Who" className="flex-[1_1_100%] md:flex-[1_1_10rem]" />}
        <select aria-label="Day for new task" value={baseDay ?? ''} onChange={(e) => { setDay(e.target.value || null); if (!e.target.value) setTime(null); }}
          className={cn(fieldClass, 'w-auto flex-1 md:flex-none')}>
          <option value="">No date</option>
          {days.map((d) => <option key={d} value={d}>{formatDay(d)}</option>)}
        </select>
        <input type="time" step={300} aria-label="Time for new task" value={toTimeInput(time)} disabled={!baseDay}
          onChange={(e) => setTime(fromTimeInput(e.target.value))} className={cn(fieldClass, 'w-auto flex-1 md:w-32 md:flex-none')} />
        <Btn tone="ghost" className="w-9 px-0" aria-label="Add several tasks" title="Add several tasks"
          onClick={() => { openEditor({ kind: 'list', date: baseDay, assigneeIds: basePeople, text }); setText(''); }}><ListPlus /></Btn>
        <Btn tone="ghost" className="w-9 px-0" aria-label="More options" title="More options"
          onClick={() => { openEditor({ kind: 'task', existing: null, fields }); setText(''); }}><SlidersHorizontal /></Btn>
        </div>
        <Btn type="submit" tone="primary" disabled={!fields.title || saving || needsDay}>{saving ? 'Adding…' : 'Add'}</Btn>
      </div>
      {detected && (
        <p className="px-3 pt-1.5 text-xs text-slate-600" aria-live="polite">
          {use ? <>Adds <strong className="font-semibold text-slate-900">{fields.title}</strong>{summary && ` · ${summary}`}</> : 'Adding exactly as typed.'}{' '}
          <button type="button" className="ml-1 underline" onClick={() => setLiteral(!literal)}>{literal ? 'Detect details' : 'Keep as typed'}</button>
        </p>
      )}
      {needsDay && <p className="px-3 pt-1 text-xs text-amber-800">Pick a day for this time, or add one like “on April 1”.</p>}
      {error && <p role="alert" className="px-3 pt-1 text-sm text-red-700">{error}</p>}
    </form>
  );
}
