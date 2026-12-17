import { useCallback, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckSquare, Download, Pencil, Plus, Trash2, Move } from 'lucide-react';
import { api } from '../lib/api';
import { ModuleIcon } from '../lib/icons';
import { pct } from '../lib/utils';
import { useAuth } from '../state/auth';
import { useModules, useProgress } from '../state/data';
import { useAdminActions } from '../components/admin';
import { applyLocalFilters, emptyFilters, FilterBar, filtersActive, type Filters } from '../components/FilterBar';
import { QuestionList } from '../components/QuestionList';
import { EmptyState, ErrorState, PageLoader, ProgressBar } from '../components/ui';

export default function ModulePageRoute() {
  const { slug } = useParams();
  // Re-mount per module so filters / selection reset when switching tabs.
  return <ModulePage key={slug} slug={slug ?? ''} />;
}

function ModulePage({ slug }: { slug: string }) {
  const modules = useModules();
  const mod = modules.data?.find((m) => m.slug === slug);
  const { isAdmin } = useAuth();
  const admin = useAdminActions();
  const { completed, bookmarked } = useProgress();
  const [sp, setSp] = useSearchParams();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['questions', { module: slug }],
    queryFn: () => api.questions.list({ module: slug, limit: 1000 }),
    enabled: !!mod,
  });

  const all = data?.items ?? [];
  const categories = useMemo(() => [...new Set(all.map((q) => q.category))], [all]);
  const visible = useMemo(() => applyLocalFilters(all, filters, completed, bookmarked), [all, filters, completed, bookmarked]);
  const doneCount = all.filter((q) => completed.has(q.id)).length;

  const openId = Number(sp.get('open')) || null;
  const setOpen = useCallback((id: number | null) => {
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      if (id) n.set('open', String(id)); else n.delete('open');
      return n;
    }, { replace: true });
  }, [setSp]);

  const toggleSelect = useCallback((id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }), []);

  if (modules.isLoading) return <PageLoader />;
  if (!mod) {
    return <EmptyState title="Module not found">This technology module does not exist (it may have been renamed or deleted). <Link className="text-accent-600 underline" to="/">Back to dashboard</Link></EmptyState>;
  }

  return (
    <div className="space-y-5">
      <header className="card p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl" style={{ background: `${mod.color}22` }}>
            <ModuleIcon name={mod.icon} className="size-6" style={{ color: mod.color }} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">{mod.name}</h1>
            {mod.description && <p className="muted mt-0.5 text-sm">{mod.description}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a className="btn" href={api.exportUrl(slug)} download><Download className="size-4" /> CSV</a>
            {isAdmin && (
              <>
                <button className="btn btn-primary" onClick={() => admin.addQuestion(mod.id)}><Plus className="size-4" /> Add question</button>
                <button className="btn btn-icon" onClick={() => admin.editModule(mod)} aria-label="Edit module" title="Edit module"><Pencil className="size-4" /></button>
                <button className="btn btn-icon btn-danger" onClick={() => admin.deleteModule(mod)} aria-label="Delete module" title="Delete module"><Trash2 className="size-4" /></button>
              </>
            )}
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <ProgressBar value={pct(doneCount, all.length)} color={mod.color} className="flex-1" />
          <span className="muted text-xs tabular-nums">{doneCount} / {all.length} completed · {pct(doneCount, all.length)}%</span>
        </div>
      </header>

      <FilterBar filters={filters} onChange={setFilters} categories={categories} resultCount={visible.length} />

      {isAdmin && all.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button className={`btn ${selectMode ? 'border-accent-500 text-accent-700 dark:text-accent-400' : ''}`} onClick={() => { setSelectMode((v) => !v); setSelected(new Set()); }}>
            <CheckSquare className="size-4" /> {selectMode ? 'Done selecting' : 'Select questions'}
          </button>
          {selectMode && (
            <>
              <button className="btn btn-ghost" onClick={() => setSelected(new Set(visible.map((q) => q.id)))}>Select all {visible.length}</button>
              <button className="btn" disabled={!selected.size} onClick={() => admin.moveQuestions(all.filter((q) => selected.has(q.id)))}>
                <Move className="size-4" /> Move {selected.size || ''} to…
              </button>
            </>
          )}
        </div>
      )}

      {isLoading ? <PageLoader /> : error ? <ErrorState error={error} retry={refetch} /> : all.length === 0 ? (
        <EmptyState title="No questions yet">
          {isAdmin ? <button className="btn btn-primary mt-2" onClick={() => admin.addQuestion(mod.id)}><Plus className="size-4" /> Add the first question</button> : 'Questions will appear here once an admin adds them.'}
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState title="No questions match your filters">
          {filtersActive(filters) && <button className="btn mt-2" onClick={() => setFilters(emptyFilters)}>Clear filters</button>}
        </EmptyState>
      ) : (
        <QuestionList questions={visible} openId={openId} onOpen={setOpen} query={filters.q}
          selectMode={selectMode} selected={selected} onSelect={toggleSelect} />
      )}
    </div>
  );
}
