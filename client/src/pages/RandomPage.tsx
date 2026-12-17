import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, CheckCircle2, Circle, Eye, Shuffle, Timer } from 'lucide-react';
import { api } from '../lib/api';
import { DIFFICULTIES } from '../lib/types';
import { cn } from '../lib/utils';
import { useModules, useProgress } from '../state/data';
import { CodeBlock, OutputBlock } from '../components/CodeBlock';
import { RichText } from '../components/RichText';
import { DifficultyBadge, EmptyState, ErrorState, ImportanceDot, PageLoader } from '../components/ui';

function useStopwatch(resetKey: unknown) {
  const [s, setS] = useState(0);
  useEffect(() => {
    setS(0);
    const id = setInterval(() => setS((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, [resetKey]);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function RandomPage() {
  const { data: modules } = useModules();
  const { bookmarked, completed, toggleBookmark, toggleCompleted } = useProgress();
  const [module, setModule] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [reveal, setReveal] = useState(false);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['questions', 'random', module, difficulty, round],
    queryFn: () => api.questions.random({ module: module || undefined, difficulty: difficulty ? [difficulty] : undefined, count: 25 }),
    staleTime: Infinity,
    gcTime: 0,
  });

  const items = data?.items ?? [];
  const q = items[index];
  const time = useStopwatch(q?.id);

  const next = () => {
    setReveal(false);
    if (index + 1 >= items.length) { setIndex(0); setRound((r) => r + 1); } else setIndex(index + 1);
  };
  const reshuffle = () => { setIndex(0); setReveal(false); setRound((r) => r + 1); };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">Random interview</h1>
        <p className="muted mt-1 text-sm">Answer out loud first, then reveal the model answer.</p>
      </div>

      <div className="card flex flex-wrap items-center gap-2 p-3">
        <select className="input !w-auto" value={module} onChange={(e) => { setModule(e.target.value); setIndex(0); setReveal(false); }} aria-label="Technology">
          <option value="">All technologies</option>
          {modules?.map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}
        </select>
        <select className="input !w-auto" value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setIndex(0); setReveal(false); }} aria-label="Difficulty">
          <option value="">Any difficulty</option>
          {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
        </select>
        <button className="btn ml-auto" onClick={reshuffle} disabled={isFetching}><Shuffle className="size-4" /> Reshuffle</button>
      </div>

      {isLoading ? <PageLoader /> : error ? <ErrorState error={error} retry={refetch} /> : !q ? (
        <EmptyState title="No questions match">Pick a different technology or difficulty.</EmptyState>
      ) : (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
            <span className="chip">{q.moduleName}</span>
            <DifficultyBadge value={q.difficulty} />
            <ImportanceDot value={q.importance} />
            <span className="muted ml-auto inline-flex items-center gap-1 text-xs tabular-nums"><Timer className="size-3.5" /> {time}</span>
            <span className="muted text-xs tabular-nums">{index + 1} / {items.length}</span>
          </div>
          <div className="space-y-4 p-5">
            <h2 className="text-xl leading-snug font-semibold text-zinc-900 dark:text-white">{q.title}</h2>
            {!reveal ? (
              <button className="btn btn-primary" onClick={() => setReveal(true)}><Eye className="size-4" /> Reveal answer</button>
            ) : (
              <div className="animate-fade space-y-4">
                <div className="rounded-lg border-l-[3px] border-accent-500 bg-accent-50/70 px-3.5 py-2.5 dark:bg-accent-500/10"><RichText text={q.shortAnswer} /></div>
                {q.detailedAnswer.trim() && q.detailedAnswer.trim() !== q.shortAnswer.trim() && <RichText text={q.detailedAnswer} />}
                {q.codeExample && <CodeBlock code={q.codeExample} language={q.codeLanguage} />}
                {q.output && <OutputBlock output={q.output} />}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 px-5 py-3 dark:border-zinc-800">
            <div className="flex gap-2">
              <button className={cn('btn', bookmarked.has(q.id) && 'text-amber-600')} onClick={() => toggleBookmark(q.id)}><Bookmark className={cn('size-4', bookmarked.has(q.id) && 'fill-current')} /> {bookmarked.has(q.id) ? 'Bookmarked' : 'Bookmark'}</button>
              <button className={cn('btn', completed.has(q.id) && 'text-emerald-600')} onClick={() => toggleCompleted(q.id)}>{completed.has(q.id) ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />} {completed.has(q.id) ? 'Completed' : 'Mark complete'}</button>
            </div>
            <button className="btn btn-primary" onClick={next}><Shuffle className="size-4" /> Next random</button>
          </div>
        </div>
      )}
    </div>
  );
}
