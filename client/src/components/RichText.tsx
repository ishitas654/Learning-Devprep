import { Fragment, type ReactNode } from 'react';
import { CodeBlock } from './CodeBlock';

/** Tiny, safe markdown subset: paragraphs, - lists, 1. lists, ``` fences, `code`, **bold**, *italic*. No raw HTML. */
function inline(text: string): ReactNode[] {
  const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*[^*\s]\*|\*[^*\s]\*)/g);
  return parts.map((p, i) => {
    if (!p) return null;
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i} className="inline">{p.slice(1, -1)}</code>;
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

export function RichText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = /^```(\w*)\s*$/.exec(line.trim());
    if (fence) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) buf.push(lines[i++]);
      i++;
      out.push(<CodeBlock key={key++} code={buf.join('\n')} language={fence[1] || undefined} className="my-3" />);
      continue;
    }
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*•]\s+/, ''));
      out.push(<ul key={key++}>{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      out.push(<ol key={key++}>{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ol>);
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^```/.test(lines[i].trim()) && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) buf.push(lines[i++]);
    out.push(<p key={key++}>{inline(buf.join(' '))}</p>);
  }
  return <div className="rich text-[15px] text-zinc-700 dark:text-zinc-300">{out}</div>;
}
