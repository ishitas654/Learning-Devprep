import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bookmark } from 'lucide-react';
import { api } from '../lib/api';
import { useProgress } from '../state/data';
import { QuestionList } from '../components/QuestionList';
import { EmptyState, ErrorState, PageLoader } from '../components/ui';

export default function BookmarksPage() {
  const { bookmarked } = useProgress();
  const ids = useMemo(() => [...bookmarked].sort((a, b) => a - b), [bookmarked]);
  const [openId, setOpenId] = useState<number | null>(null);
  // Fetch by ids but keep results visible even right after un-bookmarking one (no flicker), via placeholderData.
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['questions', 'ids', ids],
    queryFn: () => api.questions.list({ ids, limit: 1000 }),
    enabled: ids.length > 0,
    placeholderData: (prev) => prev,
  });
  const items = (data?.items ?? []).filter((q) => bookmarked.has(q.id));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">Bookmarks</h1>
        <p className="muted mt-1 text-sm">Important questions you saved to revisit.</p>
      </div>
      {ids.length === 0 ? (
        <EmptyState title="No bookmarks yet" icon={<Bookmark className="size-8" />}>
          Tap the bookmark icon on any question to save it here. <Link to="/" className="text-accent-600 underline dark:text-accent-400">Browse technologies</Link>
        </EmptyState>
      ) : isLoading ? <PageLoader /> : error ? <ErrorState error={error} retry={refetch} /> : (
        <QuestionList questions={items} openId={openId} onOpen={setOpenId} showModule />
      )}
    </div>
  );
}
