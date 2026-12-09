import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { LoadingState } from './components/States';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { CoursePage } from './pages/CoursePage';
import { HomePage } from './pages/HomePage';
import { LevelPage } from './pages/LevelPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ReferencesPage } from './pages/ReferencesPage';
import { SearchPage } from './pages/SearchPage';

// Students never download the admin code.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="levels/:level" element={<LevelPage />} />
        <Route path="courses/:slug" element={<CoursePage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="references" element={<ReferencesPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route
        path="admin/*"
        element={
          <Suspense fallback={<LoadingState label="Loading dashboard" className="state--page" />}>
            <AdminApp />
          </Suspense>
        }
      />
    </Routes>
  );
}
