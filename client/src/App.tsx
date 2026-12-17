import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { EmptyState, PageLoader } from './components/ui';
import { useAuth } from './state/auth';
import BookmarksPage from './pages/BookmarksPage';
import Dashboard from './pages/Dashboard';
import ImportExportPage from './pages/ImportExportPage';
import LoginPage from './pages/LoginPage';
import ModulePage from './pages/ModulePage';
import RandomPage from './pages/RandomPage';
import RevisionPage from './pages/RevisionPage';
import SearchPage from './pages/SearchPage';

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!isAdmin) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="m/:slug" element={<ModulePage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="bookmarks" element={<BookmarksPage />} />
        <Route path="random" element={<RandomPage />} />
        <Route path="revision" element={<RevisionPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="admin/data" element={<RequireAdmin><ImportExportPage /></RequireAdmin>} />
        <Route path="*" element={<EmptyState title="Page not found"><Link className="text-accent-600 underline" to="/">Go to the dashboard</Link></EmptyState>} />
      </Route>
    </Routes>
  );
}
