import { Route, Routes } from 'react-router';
import { PreviewProvider } from '../components/preview/PreviewContext';
import { AccountPage } from './AccountPage';
import { AdminShell } from './AdminShell';
import { AdminsPage } from './AdminsPage';
import { RequireAdmin } from './auth';
import { CourseEditorPage } from './CourseEditorPage';
import { CoursesPage } from './CoursesPage';
import { OverviewPage } from './OverviewPage';
import { ReportsPage } from './ReportsPage';
import { SettingsPage } from './SettingsPage';
import { SignInPage } from './SignInPage';
import { NoticeProvider } from './ui';
import { AdminNotFound } from './AdminNotFound';
import './admin.css';

/** The admin dashboard, loaded only when someone opens /admin. */
export default function AdminApp() {
  return (
    <NoticeProvider>
      <PreviewProvider>
        <Routes>
          <Route path="sign-in" element={<SignInPage />} />
          <Route
            element={
              <RequireAdmin>
                <AdminShell />
              </RequireAdmin>
            }
          >
            <Route index element={<OverviewPage />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/new" element={<CourseEditorPage />} />
            <Route path="courses/:id" element={<CourseEditorPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="admins" element={<AdminsPage />} />
            <Route path="*" element={<AdminNotFound />} />
          </Route>
        </Routes>
      </PreviewProvider>
    </NoticeProvider>
  );
}
