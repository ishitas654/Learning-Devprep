import { Search, X } from 'lucide-react';
import { DIFFICULTIES, IMPORTANCES, type Difficulty, type Importance, type Question, type TechModule } from '../lib/types';
import { cn } from '../lib/utils';

export interface Filters {
  q: string;
  module: string;
  difficulty: Difficulty[];
  importance: Importance[];
  category: string;
  status: 'all' | 'todo' | 'done' | 'bookmarked';
}
export const emptyFilters: Filters = { q: '', module: '', difficulty: [], importance: [], category: '', status: 'all' };

export const filtersActive = (f: Filters) =>
  !!(f.q || f.module || f.difficulty.length || f.importance.length || f.category || f.status !== 'all');

export function applyLocalFilters(list: Question[], f: Filters, completed: Set<number>, bookmarked: Set<number>, includeText = true) {
  const terms = includeText ? f.q.toLowerCase().split(/\s+/).filter(Boolean) : [];
  return list.filter((q) => {
    if (f.difficulty.length && !f.difficulty.includes(q.difficulty)) return false;
    if (f.importance.length && !f.importance.includes(q.importance)) return false;
    if (f.category && q.category !== f.category) return false;
    if (f.status === 'done' && !completed.has(q.id)) return false;
    if (f.status === 'todo' && completed.has(q.id)) return false;
    if (f.status === 'bookmarked' && !bookmarked.has(q.id)) return false;
    if (terms.length) {
      const hay = `${q.title} ${q.shortAnswer} ${q.detailedAnswer} ${q.category} ${q.codeExample ?? ''} ${q.tags.join(' ')}`.toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  categories: string[];
  modules?: TechModule[];
  searchPlaceholder?: string;
  showSearch?: boolean;
  resultCount?: number;
}

export function FilterBar({ filters: f, onChange, categories, modules, searchPlaceholder = 'Filter questions…', showSearch = true, resultCount }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...f, ...patch });
  const chip = (active: boolean) =>
    cn('rounded-md border px-2 py-1 text-xs font-medium transition-colors',
      active ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-500/15 dark:text-accent-400'
        : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800');

  return (
    <div className="card space-y-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {showSearch && (
          <div className="relative min-w-52 flex-1">
            <Search className="muted pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <input className="input !pl-8" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={searchPlaceholder} aria-label="Search questions" />
          </div>
        )}
        {modules && (
          <select className="input !w-auto" value={f.module} onChange={(e) => set({ module: e.target.value, category: '' })} aria-label="Technology">
            <option value="">All technologies</option>
            {modules.map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}
          </select>
        )}
        <select className="input !w-auto max-w-56" value={f.category} onChange={(e) => set({ category: e.target.value })} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input !w-auto" value={f.status} onChange={(e) => set({ status: e.target.value as Filters['status'] })} aria-label="Status">
          <option value="all">Any status</option>
          <option value="todo">Not completed</option>
          <option value="done">Completed</option>
          <option value="bookmarked">Bookmarked</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5" role="group" aria-label="Difficulty">
          <span className="muted mr-0.5 text-xs">Difficulty</span>
          {DIFFICULTIES.map((d) => <button key={d} className={chip(f.difficulty.includes(d))} aria-pressed={f.difficulty.includes(d)} onClick={() => set({ difficulty: toggle(f.difficulty, d) })}>{d}</button>)}
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Importance">
          <span className="muted mr-0.5 text-xs">Importance</span>
          {IMPORTANCES.map((d) => <button key={d} className={chip(f.importance.includes(d))} aria-pressed={f.importance.includes(d)} onClick={() => set({ importance: toggle(f.importance, d) })}>{d}</button>)}
        </div>
        <div className="ml-auto flex items-center gap-3">
          {resultCount !== undefined && <span className="muted text-xs tabular-nums">{resultCount} result{resultCount === 1 ? '' : 's'}</span>}
          {filtersActive(f) && <button className="muted inline-flex items-center gap-1 text-xs hover:text-zinc-900 dark:hover:text-white" onClick={() => onChange({ ...emptyFilters, module: f.module && !modules ? f.module : '' })}><X className="size-3.5" /> Clear</button>}
        </div>
      </div>
    </div>
  );
}
