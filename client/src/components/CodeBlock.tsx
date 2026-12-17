import { useMemo, useState } from 'react';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import php from 'highlight.js/lib/languages/php';
import yaml from 'highlight.js/lib/languages/yaml';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import python from 'highlight.js/lib/languages/python';
import http from 'highlight.js/lib/languages/http';
import { Check, Copy } from 'lucide-react';
import { cn } from '../lib/utils';

const registry: Record<string, any> = { javascript, typescript, xml, css, sql, bash, json, php, yaml, dockerfile, python, http };
for (const [name, def] of Object.entries(registry)) hljs.registerLanguage(name, def);

const ALIASES: Record<string, string> = {
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', ts: 'typescript', tsx: 'typescript', html: 'xml', vue: 'xml',
  sh: 'bash', shell: 'bash', zsh: 'bash', yml: 'yaml', docker: 'dockerfile', py: 'python', postgresql: 'sql', pgsql: 'sql',
};
const LABELS: Record<string, string> = { xml: 'html' };

function highlight(code: string, lang?: string | null) {
  const l = lang ? (ALIASES[lang.toLowerCase()] ?? lang.toLowerCase()) : '';
  try {
    if (l && hljs.getLanguage(l)) return { html: hljs.highlight(code, { language: l, ignoreIllegals: true }).value, lang: l };
    if (l === 'plaintext' || l === 'text') return { html: escapeHtml(code), lang: 'text' };
    const auto = hljs.highlightAuto(code, Object.keys(registry));
    return { html: auto.value, lang: auto.language ?? 'text' };
  } catch {
    return { html: escapeHtml(code), lang: 'text' };
  }
}
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function CodeBlock({ code, language, title, className }: { code: string; language?: string | null; title?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const { html, lang } = useMemo(() => highlight(code, language), [code, language]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className={cn('overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#0a0b0d]', className)}>
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-100/70 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/70">
        <span className="muted font-mono text-xs">{title ?? LABELS[lang] ?? lang}</span>
        <button className="muted inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100" onClick={copy} aria-label="Copy code">
          {copied ? <><Check className="size-3.5 text-emerald-500" /> Copied</> : <><Copy className="size-3.5" /> Copy</>}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
        <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}

export function OutputBlock({ output }: { output: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20">
      <div className="border-b border-emerald-200 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-700 uppercase dark:border-emerald-900/50 dark:text-emerald-400">Output</div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">{output}</pre>
    </div>
  );
}
