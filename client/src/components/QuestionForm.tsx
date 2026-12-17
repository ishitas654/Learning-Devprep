import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import { DIFFICULTIES, IMPORTANCES, type Difficulty, type Importance, type Question, type QuestionInput, type TechModule } from '../lib/types';
import { LANGUAGES } from '../lib/utils';
import { Spinner } from './ui';

interface Props {
  modules: TechModule[];
  initial?: Question | null;
  defaultModuleId?: number;
  submitting?: boolean;
  serverError?: string | null;
  submitLabel?: string;
  onSubmit: (data: QuestionInput) => void;
  onCancel: () => void;
}

/** Reusable add/edit form. A question is always saved under the selected technology module. */
export function QuestionForm({ modules, initial, defaultModuleId, submitting, serverError, submitLabel, onSubmit, onCancel }: Props) {
  const [moduleId, setModuleId] = useState<number>(initial?.moduleId ?? defaultModuleId ?? modules[0]?.id ?? 0);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [shortAnswer, setShortAnswer] = useState(initial?.shortAnswer ?? '');
  const [detailedAnswer, setDetailedAnswer] = useState(initial?.detailedAnswer ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'General');
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? 'Intermediate');
  const [importance, setImportance] = useState<Importance>(initial?.importance ?? 'Medium');
  const [codeExample, setCodeExample] = useState(initial?.codeExample ?? '');
  const [codeLanguage, setCodeLanguage] = useState(initial?.codeLanguage ?? '');
  const [output, setOutput] = useState(initial?.output ?? '');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const slug = modules.find((m) => m.id === moduleId)?.slug;
  const { data: cats } = useQuery({ queryKey: ['categories', slug], queryFn: () => api.categories(slug), enabled: !!slug });
  const catOptions = useMemo(() => (cats ?? []).map((c) => c.category), [cats]);

  const addTags = (raw: string) => {
    const next = raw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (next.length) setTags((cur) => [...new Set([...cur, ...next])].slice(0, 15));
    setTagInput('');
  };
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTags(tagInput); }
    else if (e.key === 'Backspace' && !tagInput && tags.length) setTags(tags.slice(0, -1));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!moduleId) errs.moduleId = 'Choose a technology module';
    if (title.trim().length < 3) errs.title = 'Question must be at least 3 characters';
    if (!shortAnswer.trim()) errs.shortAnswer = 'Short answer is required';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const pending = tagInput.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    onSubmit({
      moduleId, title: title.trim(), shortAnswer: shortAnswer.trim(), detailedAnswer, category: category.trim() || 'General',
      difficulty, importance, codeExample: codeExample.trim() ? codeExample : null,
      codeLanguage: codeExample.trim() && codeLanguage ? codeLanguage : null, output: output.trim() ? output : null,
      tags: [...new Set([...tags, ...pending])].slice(0, 15),
    });
  };

  const err = (k: string) => errors[k] && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors[k]}</p>;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {serverError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300" role="alert">{serverError}</div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="qf-module">Technology module</label>
          <select id="qf-module" className="input" value={moduleId} onChange={(e) => setModuleId(Number(e.target.value))}>
            {modules.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          {err('moduleId')}
        </div>
        <div>
          <label className="label" htmlFor="qf-category">Topic / category</label>
          <input id="qf-category" className="input" list="qf-cats" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={100} />
          <datalist id="qf-cats">{catOptions.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="qf-title">Question</label>
        <input id="qf-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={500} placeholder="e.g. What is a closure in JavaScript?" autoFocus />
        {err('title')}
      </div>

      <div>
        <label className="label" htmlFor="qf-short">Short answer</label>
        <textarea id="qf-short" className="input min-h-20" value={shortAnswer} onChange={(e) => setShortAnswer(e.target.value)} maxLength={1500} placeholder="A one or two sentence answer you can say out loud." />
        {err('shortAnswer')}
      </div>

      <div>
        <label className="label" htmlFor="qf-detail">Detailed answer</label>
        <textarea id="qf-detail" className="input min-h-36 font-mono text-[13px]" value={detailedAnswer} onChange={(e) => setDetailedAnswer(e.target.value)} placeholder={'Supports: paragraphs, "- " bullet lists, `inline code`, **bold** and ``` fenced code ```'} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="label">Difficulty</span>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Difficulty">
            {DIFFICULTIES.map((d) => (
              <button type="button" key={d} role="radio" aria-checked={difficulty === d} onClick={() => setDifficulty(d)}
                className={`btn flex-1 ${difficulty === d ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-500/15 dark:text-accent-400' : ''}`}>{d}</button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Importance</span>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Importance">
            {IMPORTANCES.map((d) => (
              <button type="button" key={d} role="radio" aria-checked={importance === d} onClick={() => setImportance(d)}
                className={`btn flex-1 ${importance === d ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-500/15 dark:text-accent-400' : ''}`}>{d}</button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-end justify-between gap-3">
          <label className="label !mb-0" htmlFor="qf-code">Code example</label>
          <select aria-label="Code language" className="input !w-auto !py-1 text-xs" value={codeLanguage} onChange={(e) => setCodeLanguage(e.target.value)}>
            <option value="">Auto-detect language</option>
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <textarea id="qf-code" className="input min-h-32 font-mono text-[13px]" spellCheck={false} value={codeExample} onChange={(e) => setCodeExample(e.target.value)} />
      </div>

      <div>
        <label className="label" htmlFor="qf-output">Output</label>
        <textarea id="qf-output" className="input min-h-16 font-mono text-[13px]" spellCheck={false} value={output} onChange={(e) => setOutput(e.target.value)} placeholder="What the code prints / returns (optional)" />
      </div>

      <div>
        <label className="label" htmlFor="qf-tags">Tags</label>
        <div className="input flex flex-wrap items-center gap-1.5 !py-1.5">
          {tags.map((t) => (
            <span key={t} className="chip">
              #{t}
              <button type="button" onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove tag ${t}`}><X className="size-3" /></button>
            </span>
          ))}
          <input id="qf-tags" className="min-w-28 flex-1 bg-transparent text-sm outline-none" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={onTagKey} onBlur={() => addTags(tagInput)} placeholder={tags.length ? '' : 'Type a tag and press Enter'} />
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <button type="button" className="btn" onClick={onCancel} disabled={submitting}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting && <Spinner />}{submitLabel ?? (initial ? 'Save changes' : 'Add question')}</button>
      </div>
    </form>
  );
}
