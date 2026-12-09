import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { AdminIdentity } from '../../../shared/types';
import { ErrorState, LoadingState } from '../components/States';
import { ApiError, adminApi, keys } from '../lib/api';

const AdminContext = createContext<AdminIdentity | null>(null);

/** The signed-in admin. Only call inside <RequireAdmin>. */
export function useAdmin(): AdminIdentity {
  const admin = useContext(AdminContext);
  if (!admin) throw new Error('useAdmin must be used inside <RequireAdmin>.');
  return admin;
}

export function useSessionQuery() {
  return useQuery({
    queryKey: keys.admin.me,
    queryFn: adminApi.me,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function isSignedOut(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

/** Shows its children only to a signed-in admin; everyone else goes to the sign-in page. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const session = useSessionQuery();
  const location = useLocation();

  if (session.isPending) return <LoadingState label="Checking your session" className="state--page" />;

  if (session.isError) {
    if (isSignedOut(session.error)) {
      const next = location.pathname + location.search;
      const to = next === '/admin' || next === '/admin/' ? '/admin/sign-in' : `/admin/sign-in?next=${encodeURIComponent(next)}`;
      return <Navigate to={to} replace />;
    }
    return (
      <div className="admin-gate-error">
        <ErrorState error={session.error} title="Could not open the dashboard" onRetry={() => session.refetch()} />
      </div>
    );
  }

  return <AdminContext.Provider value={session.data}>{children}</AdminContext.Provider>;
}
