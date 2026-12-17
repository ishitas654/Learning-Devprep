import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Circle, Move, Pencil, Trash2 } from 'lucide-react';
import type { Question } from '../lib/types';
import { cn } from '../lib/utils';
import { rememberLastOpened } from '../state/data';
import { useAdminActions } from './admin';
import { CodeBlock, OutputBlock } from './CodeBlock';
import { RichText } from './RichText';
import { DifficultyBadge, ImportanceDot } from './ui';

export function Highlight({ text, query }: { text: string; query?: string }) {
  const terms = (query ?? '').trim().split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return (
    <>
      {text.split(re).map((p, i) =>
        i % 2 ? <mark key={i} className="rounded bg-yellow-200/80 px-0.5 text-inherit dark:bg-yellow-500/30">{p}</mark> : p,
      )}
    </>
  );
}

interface Props {
  question: Question;
  open: boolean;
  onToggle: (id: number) => void;
  isAdmin: boolean;
  bookmarked: boolean;
  completed: boolean;
  onBookmark: (id: number) => void;
  onComplete: (id: number) => void;
  onPrev?: () => void;
  onNext?: () => void;
  position?: string;
  showModule?: boolean;
  query?: string;
  selectMode?: boolean;
  selected?: boolean;
  onSelect?: (id: number) => void;
}

function QuestionCardImpl(p: Props) {
  const { question: q, open } = p;
  const admin = useAdminActions();
  const [everOpened, setEverOpened] = useState(open);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setEverOpened(true);
      rememberLastOpened(q);
      // Scroll the opened card into view (after the previous card collapses).
      const t = setTimeout(() => {
        const el = ref.current;
        if (!el) return;
        const top = el.getBoundingClientRect().top;
        if (top < 70 || top > window.innerHeight * 0.6) window.scrollTo({ top: window.scrollY + top - 80, behavior: 'smooth' });
      }, 60);
      return () => clearTimeout(t);
    }
  }, [open, q]);

  const showDetail = q.detailedAnswer.trim() && q.detailedAnswer.trim() !== q.shortAnswer.trim();

  return (
    <div ref={ref} id={`q-${q.id}`} className={cn('card overflow-hidden transition-shadow', open && 'shadow-md ring-1 ring-accent-500/30 dark:ring-accent-400/25', p.selected && 'ring-2 ring-accent-500')}>
      <div className="flex items-start gap-2 px-3 py-3 sm:px-4">
        {p.selectMode ? (
          <input type="checkbox" className="mt-1 size-4 accent-indigo-600" checked={!!p.selected} onChange={() => p.onSelect?.(q.id)} aria-label={`Select ${q.title}`} />
        ) : (
          <button className={cn('mt-0.5 shrink-0 rounded-full', p.completed ? 'text-emerald-500' : 'text-zinc-300 hover:text-zinc-500 dark:text-zinc-600 dark:hover:text-zinc-400')}
            onClick={() => p.onComplete(q.id)} aria-label={p.completed ? 'Mark as not completed' : 'Mark as completed'} aria-pressed={p.completed} title={p.completed ? 'Completed' : 'Mark as completed'}>
            {p.completed ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}
          </button>
        )}
        <button className="min-w-0 flex-1 text-left" onClick={() => p.onToggle(q.id)} aria-expanded={open} aria-controls={`q-body-${q.id}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[15px] leading-snug font-semibold text-zinc-900 dark:text-zinc-50">
              <Highlight text={q.title} query={p.query} />
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <DifficultyBadge value={q.difficulty} />
            <ImportanceDot value={q.importance} />
            <span className="muted text-xs">· {q.category}</span>
            {p.showModule && <span className="chip">{q.moduleName}</span>}
          </div>
        </button>
        <button className={cn('btn btn-ghost btn-icon shrink-0', p.bookmarked ? 'text-amber-500' : 'text-zinc-400')} onClick={() => p.onBookmark(q.id)} aria-label={p.bookmarked ? 'Remove bookmark' : 'Bookmark'} aria-pressed={p.bookmarked}>
          <Bookmark className={cn('size-4.5', p.bookmarked && 'fill-current')} />
        </button>
        <button className="btn btn-ghost btn-icon shrink-0 text-zinc-400" onClick={() => p.onToggle(q.id)} aria-label={open ? 'Collapse' : 'Expand'} tabIndex={-1}>
          <ChevronDown className={cn('size-4.5 transition-transform', open && 'rotate-180')} />
        </button>
      </div>

      <div className="acc-body" data-open={open} id={`q-body-${q.id}`} role="region" aria-hidden={!open}>
        <div>
          {everOpened && (
            <div className="space-y-4 border-t border-zinc-100 px-4 pt-4 pb-4 sm:px-5 dark:border-zinc-800/80">
              <Section label="Short answer">
                <div className="rounded-lg border-l-[3px] border-accent-500 bg-accent-50/70 px-3.5 py-2.5 text-[15px] leading-relaxed text-zinc-800 dark:bg-accent-500/10 dark:text-zinc-100">
                  <RichText text={q.shortAnswer} />
                </div>
              </Section>
              {showDetail && <Section label="Detailed answer"><RichText text={q.detailedAnswer} /></Section>}
              {q.codeExample && <Section label="Code example"><CodeBlock code={q.codeExample} language={q.codeLanguage} /></Section>}
              {q.output && <Section label="Practical output"><OutputBlock output={q.output} /></Section>}
              {q.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {q.tags.map((t) => <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className="chip hover:border-accent-500 hover:text-accent-600 dark:hover:text-accent-400">#{t}</Link>)}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                <div className="flex items-center gap-1.5">
                  <button className="btn" onClick={p.onPrev} disabled={!p.onPrev}><ChevronLeft className="size-4" /> Previous</button>
                  <button className="btn" onClick={p.onNext} disabled={!p.onNext}>Next <ChevronRight className="size-4" /></button>
                  {p.position && <span className="muted ml-1 text-xs tabular-nums">{p.position}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button className={cn('btn', p.completed && 'border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400')} onClick={() => p.onComplete(q.id)}>
                    {p.completed ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />} {p.completed ? 'Completed' : 'Mark complete'}
                  </button>
                  {p.isAdmin && (
                    <>
                      <button className="btn" onClick={() => admin.editQuestion(q)}><Pencil className="size-4" /> Edit</button>
                      <button className="btn" onClick={() => admin.moveQuestions([q])}><Move className="size-4" /> Move</button>
                      <button className="btn btn-danger" onClick={() => admin.deleteQuestion(q)}><Trash2 className="size-4" /> Delete</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="muted mb-1.5 text-[11px] font-semibold tracking-wider uppercase">{label}</h4>
      {children}
    </section>
  );
}

export const QuestionCard = memo(QuestionCardImpl);
