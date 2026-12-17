import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Progress, Question } from '../lib/types';
import { useToast } from './toast';

export const useModules = () => useQuery({ queryKey: ['modules'], queryFn: api.modules.list, staleTime: 30_000 });
export const useStats = () => useQuery({ queryKey: ['stats'], queryFn: api.stats });

export function useProgress() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data } = useQuery({ queryKey: ['progress'], queryFn: api.progress.get });
  const bookmarked = useMemo(() => new Set(data?.bookmarked ?? []), [data]);
  const completed = useMemo(() => new Set(data?.completed ?? []), [data]);

  const mutation = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: { bookmarked?: boolean; completed?: boolean } }) => api.progress.set(id, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ['progress'] });
      const prev = qc.getQueryData<Progress>(['progress']);
      const upd = (list: number[], on: boolean | undefined) =>
        on === undefined ? list : on ? [...new Set([...list, id])] : list.filter((x) => x !== id);
      qc.setQueryData<Progress>(['progress'], {
        bookmarked: upd(prev?.bookmarked ?? [], patch.bookmarked),
        completed: upd(prev?.completed ?? [], patch.completed),
      });
      return { prev };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['progress'], ctx.prev);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['stats'] }),
  });

  return {
    bookmarked,
    completed,
    toggleBookmark: (id: number) => mutation.mutate({ id, patch: { bookmarked: !bookmarked.has(id) } }),
    toggleCompleted: (id: number) => mutation.mutate({ id, patch: { completed: !completed.has(id) } }),
    setCompleted: (id: number, v: boolean) => mutation.mutate({ id, patch: { completed: v } }),
  };
}

/** Invalidate everything that depends on question/module content. */
export function useInvalidateContent() {
  const qc = useQueryClient();
  return useCallback(() => {
    for (const key of ['modules', 'questions', 'stats', 'categories', 'progress']) qc.invalidateQueries({ queryKey: [key] });
  }, [qc]);
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}

export function rememberLastOpened(q: Pick<Question, 'id' | 'title' | 'moduleSlug' | 'moduleName'>) {
  localStorage.setItem('devprep-last-opened', JSON.stringify({ id: q.id, title: q.title, moduleSlug: q.moduleSlug, moduleName: q.moduleName }));
}

export function readLastOpened(): { id: number; title: string; moduleSlug: string; moduleName: string } | null {
  try {
    return JSON.parse(localStorage.getItem('devprep-last-opened') ?? 'null');
  } catch {
    return null;
  }
}
