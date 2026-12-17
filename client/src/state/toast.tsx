import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';
import { cn } from '../lib/utils';

interface Toast { id: number; kind: 'success' | 'error'; message: string }
const Ctx = createContext<{ success: (m: string) => void; error: (m: string) => void }>({ success() {}, error() {} });
let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((kind: Toast['kind'], message: string) => {
    const id = nextId++;
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 3000);
  }, [dismiss]);

  const value = { success: (m: string) => push('success', m), error: (m: string) => push('error', m) };
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex animate-pop items-start gap-2 rounded-lg border px-3 py-2.5 text-sm shadow-lg',
              t.kind === 'success'
                ? 'border-emerald-200 bg-white text-zinc-800 dark:border-emerald-900/60 dark:bg-zinc-900 dark:text-zinc-100'
                : 'border-red-200 bg-white text-zinc-800 dark:border-red-900/60 dark:bg-zinc-900 dark:text-zinc-100',
            )}
          >
            {t.kind === 'success' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-red-500" />}
            <span className="flex-1">{t.message}</span>
            <button className="muted hover:text-zinc-900 dark:hover:text-white" onClick={() => dismiss(t.id)} aria-label="Dismiss"><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
