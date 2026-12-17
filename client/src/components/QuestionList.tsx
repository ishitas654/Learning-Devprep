import { useCallback } from 'react';
import type { Question } from '../lib/types';
import { useAuth } from '../state/auth';
import { useProgress } from '../state/data';
import { QuestionCard } from './QuestionCard';

interface Props {
  questions: Question[];
  openId: number | null;
  onOpen: (id: number | null) => void;
  showModule?: boolean;
  query?: string;
  selectMode?: boolean;
  selected?: Set<number>;
  onSelect?: (id: number) => void;
}

/** Accordion list with previous/next navigation across the (already filtered) list. */
export function QuestionList({ questions, openId, onOpen, showModule, query, selectMode, selected, onSelect }: Props) {
  const { isAdmin } = useAuth();
  const { bookmarked, completed, toggleBookmark, toggleCompleted } = useProgress();
  const toggle = useCallback((id: number) => onOpen(openId === id ? null : id), [openId, onOpen]);

  return (
    <div className="space-y-2.5">
      {questions.map((q, i) => (
        <QuestionCard
          key={q.id}
          question={q}
          open={openId === q.id}
          onToggle={toggle}
          isAdmin={isAdmin}
          bookmarked={bookmarked.has(q.id)}
          completed={completed.has(q.id)}
          onBookmark={toggleBookmark}
          onComplete={toggleCompleted}
          onPrev={i > 0 ? () => onOpen(questions[i - 1].id) : undefined}
          onNext={i < questions.length - 1 ? () => onOpen(questions[i + 1].id) : undefined}
          position={`${i + 1} / ${questions.length}`}
          showModule={showModule}
          query={query}
          selectMode={selectMode}
          selected={selected?.has(q.id)}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
