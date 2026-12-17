import { createContext, useCallback, useContext, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useMatch, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { COLOR_SWATCHES, ICON_NAMES, ModuleIcon } from '../lib/icons';
import type { ModuleInput, Question, QuestionInput, TechModule } from '../lib/types';
import { cn } from '../lib/utils';
import { useInvalidateContent, useModules } from '../state/data';
import { useToast } from '../state/toast';
import { QuestionForm } from './QuestionForm';
import { ConfirmDialog, Modal, Spinner } from './ui';

interface AdminActions {
  addQuestion: (moduleId?: number) => void;
  editQuestion: (q: Question) => void;
  moveQuestions: (qs: Question[]) => void;
  deleteQuestion: (q: Question) => void;
  addModule: () => void;
  editModule: (m: TechModule) => void;
  deleteModule: (m: TechModule) => void;
}
const Ctx = createContext<AdminActions | null>(null);
export const useAdminActions = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('AdminDialogsProvider missing');
  return c;
};

type Dialog =
  | { kind: 'question'; question?: Question; moduleId?: number }
  | { kind: 'move'; questions: Question[] }
  | { kind: 'delete-question'; question: Question }
  | { kind: 'module'; module?: TechModule }
  | { kind: 'delete-module'; module: TechModule }
  | null;

/** Mounts every admin dialog once; any component can open them through useAdminActions(). Dialogs only open from controls that are rendered for admins, and the API enforces the permission regardless. */
export function AdminDialogsProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = useCallback(() => setDialog(null), []);
  const actions = useMemo<AdminActions>(() => ({
    addQuestion: (moduleId) => setDialog({ kind: 'question', moduleId }),
    editQuestion: (question) => setDialog({ kind: 'question', question }),
    moveQuestions: (questions) => setDialog({ kind: 'move', questions }),
    deleteQuestion: (question) => setDialog({ kind: 'delete-question', question }),
    addModule: () => setDialog({ kind: 'module' }),
    editModule: (module) => setDialog({ kind: 'module', module }),
    deleteModule: (module) => setDialog({ kind: 'delete-module', module }),
  }), []);

  return (
    <Ctx.Provider value={actions}>
      {children}
      {dialog?.kind === 'question' && <QuestionDialog question={dialog.question} moduleId={dialog.moduleId} onClose={close} />}
      {dialog?.kind === 'move' && <MoveDialog questions={dialog.questions} onClose={close} />}
      {dialog?.kind === 'delete-question' && <DeleteQuestionDialog question={dialog.question} onClose={close} />}
      {dialog?.kind === 'module' && <ModuleDialog module={dialog.module} onClose={close} />}
      {dialog?.kind === 'delete-module' && <DeleteModuleDialog module={dialog.module} onClose={close} />}
    </Ctx.Provider>
  );
}

function QuestionDialog({ question, moduleId, onClose }: { question?: Question; moduleId?: number; onClose: () => void }) {
  const { data: modules } = useModules();
  const toast = useToast();
  const invalidate = useInvalidateContent();
  const save = useMutation({
    mutationFn: (d: QuestionInput) => (question ? api.questions.update(question.id, d) : api.questions.create(d)),
    onSuccess: (q) => {
      invalidate();
      toast.success(question ? 'Question updated' : `Question added to ${q.moduleName}`);
      onClose();
    },
  });
  return (
    <Modal open onClose={onClose} title={question ? 'Edit question' : 'Add question'} size="lg">
      {modules ? (
        <QuestionForm modules={modules} initial={question} defaultModuleId={moduleId} submitting={save.isPending}
          serverError={save.error ? save.error.message : null} onSubmit={(d) => save.mutate(d)} onCancel={onClose} />
      ) : <div className="py-10 text-center"><Spinner /></div>}
    </Modal>
  );
}

function MoveDialog({ questions, onClose }: { questions: Question[]; onClose: () => void }) {
  const { data: modules } = useModules();
  const toast = useToast();
  const invalidate = useInvalidateContent();
  const sourceIds = new Set(questions.map((q) => q.moduleId));
  const options = (modules ?? []).filter((m) => !(sourceIds.size === 1 && sourceIds.has(m.id)));
  const [target, setTarget] = useState<number | ''>('');
  const move = useMutation({
    mutationFn: () => api.questions.move(questions.map((q) => q.id), Number(target)),
    onSuccess: (r) => {
      invalidate();
      toast.success(`Moved ${r.moved} question${r.moved === 1 ? '' : 's'} to ${modules?.find((m) => m.id === target)?.name}`);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Modal open onClose={onClose} title="Move to another module" size="sm"
      footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!target || move.isPending} onClick={() => move.mutate()}>{move.isPending && <Spinner />} Move</button>
      </>}>
      <p className="muted mb-3 text-sm">
        {questions.length === 1 ? <>Move <b className="text-zinc-800 dark:text-zinc-100">“{questions[0].title}”</b></> : <>Move <b>{questions.length} questions</b></>} to:
      </p>
      <select className="input" value={target} onChange={(e) => setTarget(e.target.value ? Number(e.target.value) : '')} aria-label="Target module">
        <option value="">Select a technology…</option>
        {options.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </Modal>
  );
}

function DeleteQuestionDialog({ question, onClose }: { question: Question; onClose: () => void }) {
  const toast = useToast();
  const invalidate = useInvalidateContent();
  const del = useMutation({
    mutationFn: () => api.questions.remove(question.id),
    onSuccess: () => { invalidate(); toast.success('Question deleted'); onClose(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <ConfirmDialog open title="Delete question?" busy={del.isPending} onClose={onClose} onConfirm={() => del.mutate()}
      message={<>“{question.title}” will be permanently deleted, including any bookmarks and progress for it.</>} />
  );
}

function ModuleDialog({ module, onClose }: { module?: TechModule; onClose: () => void }) {
  const toast = useToast();
  const invalidate = useInvalidateContent();
  const navigate = useNavigate();
  const current = useMatch('/m/:slug')?.params.slug;
  const [name, setName] = useState(module?.name ?? '');
  const [description, setDescription] = useState(module?.description ?? '');
  const [color, setColor] = useState(module?.color ?? COLOR_SWATCHES[0]);
  const [icon, setIcon] = useState(module?.icon ?? 'book-open');
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (d: ModuleInput) => (module ? api.modules.update(module.id, d) : api.modules.create(d)),
    onSuccess: (m) => {
      invalidate();
      toast.success(module ? 'Module updated' : `Added ${m.name}`);
      if (!module || current === module.slug) navigate(`/m/${m.slug}`);
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Name must be at least 2 characters');
    setError(null);
    save.mutate({ name: name.trim(), description: description.trim(), color, icon });
  };

  return (
    <Modal open onClose={onClose} title={module ? 'Edit technology module' : 'Add technology module'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">{error}</div>}
        <div>
          <label className="label" htmlFor="mf-name">Name</label>
          <input id="mf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus placeholder="e.g. Python" />
        </div>
        <div>
          <label className="label" htmlFor="mf-desc">Description</label>
          <input id="mf-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="Short summary shown on the module page" />
        </div>
        <div>
          <span className="label">Colour</span>
          <div className="flex flex-wrap items-center gap-2">
            {COLOR_SWATCHES.map((c) => (
              <button type="button" key={c} onClick={() => setColor(c)} aria-label={`Colour ${c}`} aria-pressed={color === c}
                className={cn('size-7 rounded-full border-2', color === c ? 'border-zinc-900 dark:border-white' : 'border-transparent')} style={{ background: c }} />
            ))}
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" aria-label="Custom colour" />
          </div>
        </div>
        <div>
          <span className="label">Icon</span>
          <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-9">
            {ICON_NAMES.map((n) => (
              <button type="button" key={n} onClick={() => setIcon(n)} aria-label={n} aria-pressed={icon === n} title={n}
                className={cn('btn btn-icon', icon === n && 'border-accent-500 bg-accent-50 dark:bg-accent-500/15')}>
                <ModuleIcon name={n} className="size-4" style={icon === n ? { color } : undefined} />
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>{save.isPending && <Spinner />}{module ? 'Save changes' : 'Add module'}</button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteModuleDialog({ module, onClose }: { module: TechModule; onClose: () => void }) {
  const { data: modules } = useModules();
  const toast = useToast();
  const navigate = useNavigate();
  const invalidate = useInvalidateContent();
  const [moveTo, setMoveTo] = useState<number | ''>('');
  const others = (modules ?? []).filter((m) => m.id !== module.id);
  const del = useMutation({
    mutationFn: () => api.modules.remove(module.id, moveTo ? Number(moveTo) : undefined),
    onSuccess: (r) => {
      invalidate();
      toast.success(r.moved ? `Module deleted, ${r.moved} questions moved` : 'Module deleted');
      navigate('/');
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <ConfirmDialog open title={`Delete ${module.name}?`} confirmLabel="Delete module" busy={del.isPending} onClose={onClose} onConfirm={() => del.mutate()}
      message={module.questionCount
        ? <>This module has <b>{module.questionCount} question{module.questionCount === 1 ? '' : 's'}</b>. Choose what should happen to them. This cannot be undone.</>
        : <>This empty module will be permanently deleted.</>}>
      {module.questionCount > 0 && (
        <select className="input mt-3" value={moveTo} onChange={(e) => setMoveTo(e.target.value ? Number(e.target.value) : '')} aria-label="What to do with its questions">
          <option value="">Delete its questions too</option>
          {others.map((m) => <option key={m.id} value={m.id}>Move questions to {m.name}</option>)}
        </select>
      )}
    </ConfirmDialog>
  );
}
