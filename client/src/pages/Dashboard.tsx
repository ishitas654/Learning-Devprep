import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, CheckCircle2, Library, Play, Shuffle, Zap } from 'lucide-react';
import { ModuleIcon } from '../lib/icons';
import { pct } from '../lib/utils';
import { useAuth } from '../state/auth';
import { readLastOpened, useStats } from '../state/data';
import { EmptyState, ErrorState, PageLoader, ProgressBar } from '../components/ui';
import { useAdminActions } from '../components/admin';

function StatCard({ label, value, sub, icon, tone }: { label: string; value: number | string; sub?: string; icon: React.ReactNode; tone: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <span className="muted text-xs font-medium">{label}</span>
        <span className={`grid size-8 place-items-center rounded-lg ${tone}`}>{icon}</span>
      </div>
      <div className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">{value}</div>
      {sub && <div className="muted mt-0.5 text-xs">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading, error, refetch } = useStats();
  const { isAdmin } = useAuth();
  const admin = useAdminActions();
  const last = readLastOpened();

  if (isLoading) return <PageLoader />;
  if (error || !stats) return <ErrorState error={error} retry={refetch} />;
  const { totals } = stats;
  const overall = pct(totals.completed, totals.questions);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">Dashboard</h1>
          <p className="muted mt-1 text-sm">Your interview preparation at a glance.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/random" className="btn"><Shuffle className="size-4" /> Random question</Link>
          <Link to="/revision" className="btn btn-primary"><Zap className="size-4" /> Quick revision</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total questions" value={totals.questions} sub={`across ${totals.modules} technologies`} icon={<Library className="size-4" />} tone="bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400" />
        <StatCard label="Completed" value={totals.completed} sub={`${overall}% of all questions`} icon={<CheckCircle2 className="size-4" />} tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400" />
        <StatCard label="Bookmarks" value={totals.bookmarks} sub="saved for later" icon={<Bookmark className="size-4" />} tone="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400" />
        <StatCard label="Remaining" value={totals.questions - totals.completed} sub="still to practise" icon={<Play className="size-4" />} tone="bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400" />
      </div>

      {last && (
        <Link to={`/m/${last.moduleSlug}?open=${last.id}`} className="card group flex items-center gap-3 p-4 transition-colors hover:border-accent-500/50">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-400"><Play className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <div className="muted text-xs">Continue where you left off · {last.moduleName}</div>
            <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{last.title}</div>
          </div>
          <ArrowRight className="muted size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Module progress</h2>
          {isAdmin && <button className="btn" onClick={admin.addModule}>Add technology</button>}
        </div>
        {stats.modules.length === 0 ? (
          <EmptyState title="No technology modules yet">{isAdmin ? 'Add your first module to get started.' : 'An admin needs to add modules first.'}</EmptyState>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stats.modules.map((m) => {
              const p = pct(m.completed, m.total);
              return (
                <Link key={m.id} to={`/m/${m.slug}`} className="card group p-4 transition-all hover:-translate-y-px hover:border-zinc-300 hover:shadow-md dark:hover:border-zinc-700">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 place-items-center rounded-lg" style={{ background: `${m.color}22` }}><ModuleIcon name={m.icon} className="size-4" style={{ color: m.color }} /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{m.name}</span>
                    <span className="text-sm font-medium tabular-nums">{p}%</span>
                  </div>
                  <ProgressBar value={p} color={m.color} className="mt-3" />
                  <div className="muted mt-2 flex justify-between text-xs tabular-nums">
                    <span>{m.completed} / {m.total} completed</span>
                    {m.bookmarked > 0 && <span className="inline-flex items-center gap-1"><Bookmark className="size-3" /> {m.bookmarked}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {stats.byDifficulty.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-zinc-900 dark:text-white">By difficulty</h2>
          <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
            {(['Beginner', 'Intermediate', 'Advanced'] as const).map((d) => {
              const row = stats.byDifficulty.find((x) => x.difficulty === d);
              if (!row) return null;
              return (
                <div key={d} className="flex items-center gap-4 px-4 py-3">
                  <span className="w-28 text-sm font-medium">{d}</span>
                  <ProgressBar value={pct(row.completed, row.total)} className="flex-1" />
                  <span className="muted w-24 text-right text-xs tabular-nums">{row.completed} / {row.total}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
