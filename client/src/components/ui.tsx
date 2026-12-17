import { useEffect, useRef, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { cn, difficultyStyle, importanceStyle } from '../lib/utils';
import type { Difficulty, Importance } from '../lib/types';

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-4 animate-spin', className)} aria-label="Loading" />;
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="muted flex items-center justify-center gap-2 py-24 text-sm">
      <Spinner /> {label}
    </div>
  );
}

export function EmptyState({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-14 text-center">
      {icon && <div className="muted mb-1">{icon}</div>}
      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
      {children && <div className="muted max-w-md text-sm">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="card border-red-200 p-6 text-sm dark:border-red-900/60">
      <p className="font-semibold text-red-600 dark:text-red-400">Something went wrong</p>
      <p className="muted mt-1">{error instanceof Error ? error.message : 'Unknown error'}</p>
      {retry && <button className="btn mt-3" onClick={retry}>Try again</button>}
    </div>
  );
}

export function ProgressBar({ value, color, className }: { value: number; color?: string; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800', className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-accent-500 transition-all duration-500" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}

export function DifficultyBadge({ value }: { value: Difficulty }) {
  return <span className={cn('inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium', difficultyStyle[value])}>{value}</span>;
}

export function ImportanceDot({ value }: { value: Importance }) {
  return (
    <span className="muted inline-flex items-center gap-1 text-xs" title={`${value} importance`}>
      <span className={cn('size-2 rounded-full', importanceStyle[value])} /> {value}
    </span>
  );
}

export function Modal({
  open, onClose, title, children, size = 'md', footer,
}: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prevFocus?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-zinc-950/50 p-3 backdrop-blur-[2px] sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cn('card my-auto w-full animate-pop shadow-2xl outline-none', width)}>
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><X className="size-4" /></button>
        </div>
        <div className="p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open, title, message, confirmLabel = 'Delete', busy, onConfirm, onClose, children,
}: {
  open: boolean; title: string; message: ReactNode; confirmLabel?: string; busy?: boolean; onConfirm: () => void; onClose: () => void; children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary !border-red-600 !bg-red-600 hover:!bg-red-700" onClick={onConfirm} disabled={busy}>
            {busy && <Spinner />} {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-sm leading-relaxed">{message}</div>
      {children}
    </Modal>
  );
}
