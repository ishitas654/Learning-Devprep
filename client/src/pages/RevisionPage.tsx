import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Check, ChevronLeft, ChevronRight, RotateCw, Shuffle } from 'lucide-react';
import { api } from '../lib/api';
import { cn, pct, shuffle } from '../lib/utils';
import { useModules, useProgress } from '../state/data';
import { CodeBlock, OutputBlock } from '../components/CodeBlock';
import { RichText } from '../components/RichText';
import { DifficultyBadge, EmptyState, ErrorState, ImportanceDot, PageLoader, ProgressBar } from '../components/ui';

/** Flash-card style revision: question on the front, short answer on the back. Keyboard: ← → space b c */
export default function RevisionPage() {
  const { data: modules } = useModules();
  const { bookmarked, completed, toggleBookmark, setCompleted } = useProgress();
  const [module, setModule] = useState('');
  const [onlyHigh, setOnlyHigh] = useState(false);
  const [hideDone, setHideDone] = useState(true);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [shuffled, setShuffled] = useState(false);
  const [seed, setSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [more, setMore] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['questions', { module: module || 'all', revision: true }],
    queryFn: () => api.questions.list({ module: module || undefined, limit: 1000 }),
  });

  // Freeze the deck membership while studying so cards don't vanish when marked complete.
  const [frozenDone] = useState(() => new Set(completed));
  const deck = useMemo(() => {
    let list = data?.items ?? [];
    if (onlyHigh) list = list.filter((q) => q.importance === 'High');
    if (hideDone) list = list.filter((q) => !frozenDone.has(q.id));
    if (onlyBookmarked) list = list.filter((q) => bookmarked.has(q.id));
    return shuffled ? shuffle(list) : list;
    // bookmarked intentionally not a dependency: toggling it must not reshuffle the deck
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, onlyHigh, hideDone, onlyBookmarked, shuffled, seed, frozenDone]);

  const q = deck[index];
  const go = useCallback((d: number) => { setFlipped(false); setMore(false); setIndex((i) => Math.min(Math.max(i + d, 0), Math.max(deck.length - 1, 0))); }, [deck.length]);
  useEffect(() => { setIndex(0); setFlipped(false); setMore(false); }, [module, onlyHigh, hideDone, onlyBookmarked, shuffled, seed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/input|textarea|select/i.test((e.target as HTMLElement).tagName)) return;
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped((f) => !f); }
      else if (e.key === 'b' && q) toggleBookmark(q.id);
      else if (e.key === 'c' && q) setCompleted(q.id, !completed.has(q.id));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, q, completed, toggleBookmark, setCompleted]);

  const toggle = (label: string, v: boolean, set: (b: boolean) => void) => (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm"><input type="checkbox" className="accent-indigo-600" checked={v} onChange={(e) => set(e.target.checked)} /> {label}</label>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">Quick revision</h1>
        <p className="muted mt-1 text-sm">Flash-cards of short answers. Use <kbd className="rounded border border-zinc-300 px-1 text-xs dark:border-zinc-700">←</kbd> <kbd className="rounded border border-zinc-300 px-1 text-xs dark:border-zinc-700">→</kbd> to move, <kbd className="rounded border border-zinc-300 px-1 text-xs dark:border-zinc-700">Space</kbd> to flip.</p>
      </div>

      <div className="card flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
        <select className="input !w-auto" value={module} onChange={(e) => setModule(e.target.value)} aria-label="Technology">
          <option value="">All technologies</option>
          {modules?.map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}
        </select>
        {toggle('High importance only', onlyHigh, setOnlyHigh)}
        {toggle('Hide completed', hideDone, setHideDone)}
        {toggle('Bookmarked only', onlyBookmarked, setOnlyBookmarked)}
        {toggle('Shuffle', shuffled, (v) => { setShuffled(v); setSeed((s) => s + 1); })}
        {shuffled && <button className="btn btn-ghost" onClick={() => setSeed((s) => s + 1)}><Shuffle className="size-4" /> Reshuffle</button>}
      </div>

      {isLoading ? <PageLoader /> : error ? <ErrorState error={error} retry={refetch} /> : !q ? (
        <EmptyState title="Nothing to revise">No questions match these options. Try turning off “Hide completed”.</EmptyState>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <ProgressBar value={pct(index + 1, deck.length)} className="flex-1" />
            <span className="muted text-xs tabular-nums">{index + 1} / {deck.length}</span>
          </div>

          <div className="card min-h-72 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
              <span className="chip">{q.moduleName}</span>
              <span className="muted text-xs">{q.category}</span>
              <DifficultyBadge value={q.difficulty} />
              <ImportanceDot value={q.importance} />
              {completed.has(q.id) && <span className="ml-auto inline-flex items-center gap-1 text-xs text-emerald-600"><Check className="size-3.5" /> Completed</span>}
            </div>
            <div className="space-y-4 p-5">
              <h2 className="text-xl leading-snug font-semibold text-zinc-900 dark:text-white">{q.title}</h2>
              {!flipped ? (
                <button className="btn btn-primary" onClick={() => setFlipped(true)}><RotateCw className="size-4" /> Show answer</button>
              ) : (
                <div className="animate-fade space-y-3">
                  <div className="rounded-lg border-l-[3px] border-accent-500 bg-accent-50/70 px-3.5 py-2.5 dark:bg-accent-500/10"><RichText text={q.shortAnswer} /></div>
                  {(q.codeExample || (q.detailedAnswer.trim() && q.detailedAnswer.trim() !== q.shortAnswer.trim())) && (
                    <button className="text-sm text-accent-600 hover:underline dark:text-accent-400" onClick={() => setMore((m) => !m)}>{more ? 'Hide details' : 'Show details & code'}</button>
                  )}
                  {more && (
                    <div className="space-y-3">
                      {q.detailedAnswer.trim() !== q.shortAnswer.trim() && <RichText text={q.detailedAnswer} />}
                      {q.codeExample && <CodeBlock code={q.codeExample} language={q.codeLanguage} />}
                      {q.output && <OutputBlock output={q.output} />}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button className="btn" onClick={() => go(-1)} disabled={index === 0}><ChevronLeft className="size-4" /> Previous</button>
            <div className="flex gap-2">
              <button className={cn('btn', bookmarked.has(q.id) && 'text-amber-600')} onClick={() => toggleBookmark(q.id)} title="Bookmark (b)"><Bookmark className={cn('size-4', bookmarked.has(q.id) && 'fill-current')} /></button>
              <button className="btn" onClick={() => go(1)} disabled={index >= deck.length - 1}>Again later</button>
              <button className="btn btn-primary" onClick={() => { setCompleted(q.id, true); go(1); }} title="Mark complete and continue (c to toggle)"><Check className="size-4" /> Got it</button>
            </div>
            <button className="btn" onClick={() => go(1)} disabled={index >= deck.length - 1}>Next <ChevronRight className="size-4" /></button>
          </div>
        </>
      )}
    </div>
  );
}
