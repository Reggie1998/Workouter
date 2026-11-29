import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { muscleLabel, type MuscleId } from '../domain/muscles';
import type { MuscleStatus } from '../domain/weeklyStats';

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-semibold',
  secondary: 'bg-slate-800 text-slate-100 hover:bg-slate-700',
  ghost: 'text-slate-300 hover:bg-slate-800',
  danger: 'bg-rose-600/90 text-white hover:bg-rose-500',
};

export function Button({
  variant = 'secondary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm transition active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none',
        variants[variant],
        className,
      )}
    />
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800', className)}>{children}</div>;
}

export function PageHeader({ title, right, back }: { title: string; right?: ReactNode; back?: string }) {
  return (
    <header className="sticky top-0 z-10 -mx-4 mb-4 flex items-center gap-2 bg-slate-950/90 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur">
      {back && (
        <Link to={back} className="-ml-2 rounded-lg px-2 py-1 text-xl text-slate-400 hover:text-slate-100" aria-label="Back">
          ‹
        </Link>
      )}
      <h1 className="flex-1 truncate text-xl font-bold">{title}</h1>
      {right}
    </header>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">{children}</div>;
}

export const statusClasses: Record<MuscleStatus, string> = {
  red: 'bg-rose-500/15 text-rose-300 ring-rose-500/40',
  yellow: 'bg-amber-400/15 text-amber-200 ring-amber-400/40',
  green: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/40',
};
export const statusDot: Record<MuscleStatus, string> = {
  red: 'bg-rose-500',
  yellow: 'bg-amber-400',
  green: 'bg-emerald-500',
};

export function MuscleChip({ muscle, kind = 'primary' }: { muscle: MuscleId; kind?: 'primary' | 'secondary' }) {
  return (
    <span
      className={cx(
        'rounded-full px-2 py-0.5 text-[11px]',
        kind === 'primary' ? 'bg-sky-500/20 text-sky-200' : 'bg-slate-800 text-slate-400',
      )}
    >
      {muscleLabel(muscle)}
    </span>
  );
}

/** Numeric input with −/+ buttons, sized for thumbs. */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  label,
  className,
  size = 'md',
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  label?: string;
  className?: string;
  /** `lg`: big thumb-sized controls for the live workout. */
  size?: 'md' | 'lg';
}) {
  const set = (v: number) => onChange(Math.max(min, Math.round(v * 100) / 100));
  const btn = size === 'lg' ? 'px-5 py-4 text-3xl' : 'px-3 py-2 text-lg';
  // Keep raw text while editing so "62." or "" don't get clobbered mid-typing.
  const [text, setText] = useState<string | null>(null);
  return (
    <div className={cx('flex items-center rounded-xl bg-slate-800', className)}>
      <button type="button" className={cx(btn, 'text-slate-400 active:text-white')} onClick={() => set(value - step)} aria-label={`Decrease ${label ?? ''}`}>
        −
      </button>
      <input
        inputMode="decimal"
        aria-label={label}
        className={cx('w-full min-w-0 bg-transparent text-center font-semibold tabular-nums outline-none', size === 'lg' ? 'text-4xl' : 'text-base')}
        value={text ?? (Number.isFinite(value) ? String(value) : '')}
        onChange={(e) => {
          setText(e.target.value);
          const v = parseFloat(e.target.value.replace(',', '.'));
          if (Number.isFinite(v)) onChange(Math.max(min, v));
        }}
        onFocus={(e) => {
          setText(String(value));
          e.target.select();
        }}
        onBlur={() => setText(null)}
      />
      <button type="button" className={cx(btn, 'text-slate-400 active:text-white')} onClick={() => set(value + step)} aria-label={`Increase ${label ?? ''}`}>
        +
      </button>
    </div>
  );
}

/** Bottom sheet modal. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-slate-900 ring-1 ring-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg px-2 text-2xl leading-none text-slate-400" aria-label="Close">
            ×
          </button>
        </div>
        <div className="overflow-y-auto p-4 pb-[max(env(safe-area-inset-bottom),1rem)]">{children}</div>
      </div>
    </div>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cx('w-full rounded-xl bg-slate-800 px-3 py-2.5 outline-none ring-emerald-500 focus:ring-2', props.className)}
    />
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-400">{children}</div>;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-lg px-3 py-1.5 text-sm',
            value === o.value ? 'bg-slate-700 font-semibold text-white' : 'text-slate-400',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
