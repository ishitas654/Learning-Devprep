import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SearchX } from 'lucide-react';
import { api } from '../lib/api';
import { useDebounced, useModules, useProgress } from '../state/data';
import { applyLocalFilters, emptyFilters, FilterBar, type Filters } from '../components/FilterBar';
import { QuestionList } from '../components/QuestionList';
import { EmptyState, ErrorState, PageLoader } from '../components/ui';

export default function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') ?? '';
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [openId, setOpenId] = useState<number | null>(null);
  const { data: modules } = useModules();
  const { completed, bookmarked } = useProgress();
  const dq = useDebounced(q, 200);

  const { data: cats } = useQuery({ queryKey: ['categories', filters.module], queryFn: () => api.categories(filters.module || undefined) });
  const { data, isFetching, error, refetch } = useQuery({
    queryKey: ['questions', 'search', dq, filters.module, filters.difficulty, filters.importance, filters.category],
    queryFn: () => api.questions.list({ q: dq, module: filters.module || undefined, difficulty: filters.difficulty, importance: filters.importance, category: filters.category ? [filters.category] : undefined, limit: 300 }),
    placeholderData: (prev) => prev,
  });

  const visible = useMemo(() => applyLocalFilters(data?.items ?? [], filters, completed, bookmarked, false), [data, filters, completed, bookmarked]);
  const onChange = useCallback((f: Filters) => {
    if (f.q !== q) setSp((p) => { const n = new URLSearchParams(p); if (f.q) n.set('q', f.q); else n.delete('q'); return n; }, { replace: true });
    setFilters(f);
  }, [q, setSp]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">Search</h1>
        <p className="muted mt-1 text-sm">{q ? <>Results for <b className="text-zinc-800 dark:text-zinc-100">“{q}”</b> across every technology, question and answer.</> : 'Search across every technology, question, answer, code example and tag.'}</p>
      </div>
      <FilterBar filters={{ ...filters, q }} onChange={onChange} categories={(cats ?? []).map((c) => c.category)} modules={modules} searchPlaceholder="Search questions and answers…" resultCount={data ? visible.length : undefined} />
      {error ? <ErrorState error={error} retry={refetch} /> : !data ? <PageLoader /> : visible.length === 0 ? (
        <EmptyState title="No results" icon={<SearchX className="size-8" />}>Try different keywords or clear some filters.</EmptyState>
      ) : (
        <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
          <QuestionList questions={visible} openId={openId} onOpen={setOpenId} showModule query={q} />
          {data.total > data.items.length && <p className="muted mt-3 text-center text-xs">Showing the first {data.items.length} of {data.total} matches — refine your search to narrow it down.</p>}
        </div>
      )}
    </div>
  );
}
