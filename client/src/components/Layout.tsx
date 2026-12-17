import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark, Code2, FileSpreadsheet, LayoutDashboard, LogIn, LogOut, Menu, Moon, Plus, Search, Shield, Shuffle, Sun, X, Zap,
} from 'lucide-react';
import { ModuleIcon } from '../lib/icons';
import { cn, pct } from '../lib/utils';
import { useAuth } from '../state/auth';
import { useDebounced, useModules, useProgress, useStats } from '../state/data';
import { useTheme } from '../state/theme';
import { useToast } from '../state/toast';
import { AdminDialogsProvider, useAdminActions } from './admin';
import { ProgressBar } from './ui';

const navLink = ({ isActive }: { isActive: boolean }) =>
  cn('flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors',
    isActive ? 'bg-zinc-200/70 text-zinc-900 dark:bg-zinc-800 dark:text-white' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100');

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { data: modules } = useModules();
  const { data: stats } = useStats();
  const { bookmarked } = useProgress();
  const { isAdmin } = useAuth();
  const admin = useAdminActions();
  const statBySlug = new Map(stats?.modules.map((m) => [m.slug, m]));

  return (
    <div className="flex h-full flex-col" onClick={(e) => (e.target as HTMLElement).closest('a') && onNavigate?.()}>
      <Link to="/" className="flex items-center gap-2.5 px-4 py-4">
        <span className="grid size-8 place-items-center rounded-lg bg-accent-500 text-white shadow-sm"><Code2 className="size-4.5" /></span>
        <span className="text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-white">DevPrep Hub</span>
      </Link>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-4" aria-label="Main">
        <div className="space-y-0.5">
          <NavLink to="/" end className={navLink}><LayoutDashboard className="size-4" /> Dashboard</NavLink>
          <NavLink to="/random" className={navLink}><Shuffle className="size-4" /> Random interview</NavLink>
          <NavLink to="/revision" className={navLink}><Zap className="size-4" /> Quick revision</NavLink>
          <NavLink to="/bookmarks" className={navLink}>
            <Bookmark className="size-4" /> Bookmarks
            {bookmarked.size > 0 && <span className="muted ml-auto text-xs tabular-nums">{bookmarked.size}</span>}
          </NavLink>
          {isAdmin && <NavLink to="/admin/data" className={navLink}><FileSpreadsheet className="size-4" /> Import / Export</NavLink>}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between px-2.5">
            <h2 className="muted text-[11px] font-semibold tracking-wider uppercase">Technologies</h2>
            {isAdmin && (
              <button className="muted rounded p-0.5 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white" onClick={admin.addModule} aria-label="Add technology module" title="Add technology module">
                <Plus className="size-4" />
              </button>
            )}
          </div>
          <div className="space-y-0.5">
            {modules?.map((m) => {
              const s = statBySlug.get(m.slug);
              const value = s ? pct(s.completed, s.total) : 0;
              return (
                <NavLink key={m.id} to={`/m/${m.slug}`} className={navLink} title={s ? `${s.completed}/${s.total} completed` : undefined}>
                  <ModuleIcon name={m.icon} className="size-4 shrink-0" style={{ color: m.color }} />
                  <span className="min-w-0 flex-1 truncate">{m.name}</span>
                  {value === 100 && m.questionCount > 0 ? <span className="text-xs text-emerald-500">✓</span> : <span className="muted text-xs tabular-nums">{m.questionCount}</span>}
                </NavLink>
              );
            })}
            {modules && !modules.length && <p className="muted px-2.5 py-2 text-xs">No modules yet.</p>}
          </div>
        </div>
      </nav>

      {stats && (
        <div className="border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="muted mb-1.5 flex justify-between text-xs">
            <span>Overall progress</span>
            <span className="tabular-nums">{stats.totals.completed}/{stats.totals.questions}</span>
          </div>
          <ProgressBar value={pct(stats.totals.completed, stats.totals.questions)} />
        </div>
      )}
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const { theme, toggle } = useTheme();
  const { user, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sp] = useSearchParams();
  const onSearchPage = location.pathname === '/search';
  const [value, setValue] = useState(onSearchPage ? (sp.get('q') ?? '') : '');
  const debounced = useDebounced(value, 350);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the box in sync when the URL changes (e.g. clicking a tag).
  useEffect(() => { if (onSearchPage) setValue(sp.get('q') ?? ''); else if (location.pathname !== '/search') setValue(''); }, [onSearchPage, sp, location.pathname]);
  // Live search as you type.
  useEffect(() => {
    if (debounced.trim() && debounced !== (sp.get('q') ?? '') && (onSearchPage || value === debounced)) {
      navigate(`/search?q=${encodeURIComponent(debounced.trim())}`, { replace: onSearchPage });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? '');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); inputRef.current?.focus(); inputRef.current?.select(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-zinc-200 bg-[#fbfbfa]/85 px-3 py-2.5 backdrop-blur sm:px-6 dark:border-zinc-800 dark:bg-[#0d0e10]/85">
      <button className="btn btn-ghost btn-icon lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu className="size-5" /></button>
      <form className="relative max-w-xl flex-1" role="search" onSubmit={(e) => { e.preventDefault(); if (value.trim()) navigate(`/search?q=${encodeURIComponent(value.trim())}`); }}>
        <Search className="muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <input ref={inputRef} className="input !rounded-lg !bg-white/70 !pl-9 dark:!bg-zinc-900/70" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Search all questions and answers…" aria-label="Global search" />
        <kbd className="muted pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-zinc-300 px-1.5 text-[10px] sm:block dark:border-zinc-700">/</kbd>
      </form>
      <div className="ml-auto flex items-center gap-1.5">
        {isAdmin && <span className="hidden items-center gap-1 rounded-md bg-accent-50 px-2 py-1 text-xs font-medium text-accent-700 sm:inline-flex dark:bg-accent-500/15 dark:text-accent-400"><Shield className="size-3.5" /> Admin</span>}
        <button className="btn btn-ghost btn-icon" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title="Toggle theme">
          {theme === 'dark' ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
        </button>
        {user ? (
          <button className="btn" onClick={async () => { await logout(); toast.success('Signed out'); navigate('/'); }} title={user.email}><LogOut className="size-4" /><span className="hidden sm:inline">Sign out</span></button>
        ) : (
          <Link to="/login" className="btn"><LogIn className="size-4" /><span className="hidden sm:inline">Admin sign in</span></Link>
        )}
      </div>
    </header>
  );
}

export function Layout() {
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  useEffect(() => { setDrawer(false); }, [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawer]);

  return (
    <AdminDialogsProvider>
      <div className="min-h-screen lg:pl-72">
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-zinc-200 bg-[#f6f6f4] lg:block dark:border-zinc-800 dark:bg-[#0a0b0c]">
          <SidebarContent />
        </aside>
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 animate-fade bg-zinc-950/50" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-pop border-r border-zinc-200 bg-[#f6f6f4] dark:border-zinc-800 dark:bg-[#0a0b0c]">
              <button className="btn btn-ghost btn-icon absolute top-3 right-2" onClick={() => setDrawer(false)} aria-label="Close menu"><X className="size-4" /></button>
              <SidebarContent onNavigate={() => setDrawer(false)} />
            </aside>
          </div>
        )}
        <Topbar onMenu={() => setDrawer(true)} />
        <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8"><Outlet /></main>
      </div>
    </AdminDialogsProvider>
  );
}
