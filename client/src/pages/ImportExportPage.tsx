import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, FileDown, FileUp, Upload } from 'lucide-react';
import { api } from '../lib/api';
import type { ImportResult } from '../lib/types';
import { downloadText } from '../lib/utils';
import { useInvalidateContent, useModules } from '../state/data';
import { useToast } from '../state/toast';
import { Spinner } from '../components/ui';

const TEMPLATE =
  'module,question,short_answer,detailed_answer,category,difficulty,importance,code_example,code_language,output,tags\n' +
  'JavaScript,"What is a closure?","A function that remembers variables from its outer scope.","Closures are created every time a function is created.",Functions,Intermediate,High,"function counter() {\n  let n = 0;\n  return () => ++n;\n}",javascript,,closures|scope\n';

export default function ImportExportPage() {
  const { data: modules } = useModules();
  const toast = useToast();
  const invalidate = useInvalidateContent();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [duplicates, setDuplicates] = useState<'skip' | 'update'>('skip');
  const [exportModule, setExportModule] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const imp = useMutation({
    mutationFn: () => api.importCsv(text, duplicates),
    onSuccess: (r) => { setResult(r); invalidate(); toast.success(`Imported ${r.created} new, updated ${r.updated}, skipped ${r.skipped}`); },
    onError: (e: Error) => { setResult(null); toast.error(e.message); },
  });

  const onFile = async (f?: File) => {
    if (!f) return;
    if (f.size > 4_000_000) return toast.error('File is too large (max 4 MB)');
    setFileName(f.name);
    setText(await f.text());
    setResult(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">Import / Export</h1>
        <p className="muted mt-1 text-sm">Back up questions to CSV or bulk-add them. Unknown technology names create new modules automatically.</p>
      </div>

      <section className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold"><FileDown className="size-4" /> Export CSV</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input !w-auto" value={exportModule} onChange={(e) => setExportModule(e.target.value)} aria-label="Technology to export">
            <option value="">All technologies</option>
            {modules?.map((m) => <option key={m.id} value={m.slug}>{m.name} ({m.questionCount})</option>)}
          </select>
          <a className="btn btn-primary" href={api.exportUrl(exportModule || undefined)} download><Download className="size-4" /> Download CSV</a>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold"><FileUp className="size-4" /> Import CSV</h2>
          <button className="btn btn-ghost text-xs" onClick={() => downloadText('devprep-template.csv', TEMPLATE)}>Download template</button>
        </div>
        <p className="muted text-sm">
          Columns: <code className="font-mono text-xs">module, question, short_answer, detailed_answer, category, difficulty, importance, code_example, code_language, output, tags</code>.
          Separate tags with <code className="font-mono text-xs">|</code>. Required: module, question, short_answer.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <button className="btn" onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Choose CSV file</button>
          {fileName && <span className="muted text-sm">{fileName}</span>}
        </div>
        <textarea className="input min-h-40 font-mono text-xs" value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} placeholder="…or paste CSV content here" spellCheck={false} aria-label="CSV content" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="muted inline-flex items-center gap-2 text-sm">
            If a question already exists in the module:
            <select className="input !w-auto !py-1" value={duplicates} onChange={(e) => setDuplicates(e.target.value as 'skip' | 'update')}>
              <option value="skip">Skip it</option>
              <option value="update">Update it</option>
            </select>
          </label>
          <button className="btn btn-primary" disabled={!text.trim() || imp.isPending} onClick={() => imp.mutate()}>{imp.isPending && <Spinner />} Import</button>
        </div>

        {result && (
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900/60" role="status">
            <p><b>{result.created}</b> created · <b>{result.updated}</b> updated · <b>{result.skipped}</b> skipped · <b>{result.modulesCreated}</b> new modules · <b className={result.errorCount ? 'text-red-600' : ''}>{result.errorCount}</b> errors</p>
            {result.errors.length > 0 && (
              <ul className="mt-2 max-h-40 list-disc space-y-0.5 overflow-auto pl-5 text-xs text-red-600 dark:text-red-400">
                {result.errors.map((e) => <li key={e.row}>Row {e.row}: {e.message}</li>)}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
