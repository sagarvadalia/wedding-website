import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, Check, MessageCircle, Phone, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { personStyle, useSchedule } from './context';
import { telUrl, whatsappUrl } from './planning';
import type { Person } from './types';

type Tone = 'primary' | 'secondary' | 'ghost' | 'danger';
const TONES: Record<Tone, string> = {
  primary: 'bg-ocean-deep text-white hover:bg-ocean-deep/90',
  secondary: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'text-red-700 hover:bg-red-50',
};

export function Btn({ tone = 'secondary', className, type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type={type}
      className={cn('inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4', TONES[tone], className)}
      {...props}
    />
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn('space-y-1', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">{label}</label>
      {children(id)}
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function PersonChip({ person, onRemove }: { person: Person; onRemove?: () => void }) {
  return (
    <span style={personStyle(person.color)} className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-4 font-medium">
      <span className="truncate">{person.name}</span>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${person.name}`} className="-mr-1 rounded-full p-0.5 hover:bg-black/10">
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

export function People({ ids, max = 3 }: { ids: string[]; max?: number }) {
  const { people } = useSchedule();
  const list = ids.flatMap((id) => people.get(id) ?? []);
  if (list.length === 0) return null;
  const shown = list.length > max ? list.slice(0, max - 1) : list;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 align-middle">
      {shown.map((p) => <PersonChip key={p.id} person={p} />)}
      {shown.length < list.length && (
        <span title={list.map((p) => p.name).join(', ')} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs leading-4 font-medium text-slate-600">
          +{list.length - shown.length}
        </span>
      )}
    </span>
  );
}

export function ConflictNote({ id }: { id: string }) {
  const { conflicts, people } = useSchedule();
  const list = conflicts.get(id);
  if (!list?.length) return null;
  const first = list[0];
  return (
    <span className="mt-0.5 flex items-start gap-1 text-xs font-medium text-amber-800">
      <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />
      <span>
        {people.get(first.personId)?.name} overlaps with {first.otherTitle}
        {list.length > 1 && ` (+${list.length - 1} more)`}
      </span>
    </span>
  );
}

export function CheckCircle({ checked, label, onToggle, large, disabled }: { checked: boolean; label: string; onToggle: () => void; large?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={cn('group -m-1.5 grid shrink-0 place-items-center rounded-full disabled:opacity-60', large ? 'size-11' : 'size-8')}
    >
      <span className={cn('grid place-items-center rounded-full border-2 transition-colors', large ? 'size-7' : 'size-5',
        checked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-400 bg-white text-transparent group-hover:border-emerald-600 group-hover:text-emerald-600')}>
        <Check className={large ? 'size-4' : 'size-3'} strokeWidth={3} aria-hidden />
      </span>
    </button>
  );
}

export function ProgressBar({ done, total }: { done: number; total: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`${done} of ${total} done`}>
      <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center">
      <p className="font-medium text-slate-800">{title}</p>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

/** Side panel on desktop, bottom sheet on phones. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/40 sm:inset-y-0 sm:right-0 sm:left-auto sm:h-dvh sm:max-h-none sm:w-[28rem] sm:rounded-none"
    >
      <div className="flex max-h-[92dvh] flex-col sm:h-full sm:max-h-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 id={titleId} className="font-body text-lg font-semibold">{title}</h2>
          <Btn tone="ghost" className="w-9 px-0" onClick={onClose} aria-label="Close"><X /></Btn>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function LinkBtn({ href, children, label, className }: { href: string; children: ReactNode; label?: string; className?: string }) {
  const external = href.startsWith('http');
  return (
    <a href={href} aria-label={label} title={label} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}
      className={cn('inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors [&_svg]:size-4', TONES.secondary, className)}>
      {children}
    </a>
  );
}

export function ContactLinks({ name, phone, compact }: { name: string; phone: string; compact?: boolean }) {
  if (!phone) return null;
  return (
    <span className="inline-flex shrink-0 gap-1.5 print:hidden" data-sentry-mask>
      <LinkBtn href={telUrl(phone)} label={`Call ${name}`} className={cn(compact && 'w-9 px-0')}><Phone />{!compact && 'Call'}</LinkBtn>
      <LinkBtn href={whatsappUrl(phone)} label={`WhatsApp ${name}`} className={cn(compact && 'w-9 px-0')}><MessageCircle />{!compact && 'WhatsApp'}</LinkBtn>
    </span>
  );
}

export function TentativeTag() {
  return <span className="rounded border border-dashed border-slate-500 bg-white/70 px-1.5 text-[11px] leading-4 font-medium whitespace-nowrap text-slate-700">To confirm</span>;
}

/** Pick an existing person in one step. */
export function PersonSelect({ label, placeholder, value = '', onPick, className, allowNone }: {
  label: string; placeholder: string; value?: string; onPick: (id: string) => void; className?: string; allowNone?: boolean;
}) {
  const { data } = useSchedule();
  return (
    <select aria-label={label} value={value} onChange={(e) => { if (e.target.value || allowNone) onPick(e.target.value); }}
      className={cn('h-8 max-w-40 shrink-0 rounded-md border border-slate-300 bg-white px-1.5 text-sm text-slate-700', className)}>
      <option value="" disabled={!allowNone}>{placeholder}</option>
      {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

export function SheetBody({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-8">{children}</div>
      <div className="space-y-2 border-t border-slate-200 px-5 py-3">{footer}</div>
    </>
  );
}
