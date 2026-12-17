import clsx, { type ClassValue } from 'clsx';
import type { Difficulty, Importance } from './types';

export const cn = (...v: ClassValue[]) => clsx(v);

export const difficultyStyle: Record<Difficulty, string> = {
  Beginner: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60',
  Intermediate: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60',
  Advanced: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60',
};

export const importanceStyle: Record<Importance, string> = {
  High: 'bg-red-500',
  Medium: 'bg-amber-400',
  Low: 'bg-zinc-400',
};

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function downloadText(filename: string, text: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const LANGUAGES = [
  'javascript', 'typescript', 'html', 'css', 'sql', 'php', 'bash', 'json', 'yaml', 'dockerfile', 'python', 'http', 'plaintext',
];
