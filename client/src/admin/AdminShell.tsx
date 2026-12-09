import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { adminApi, keys } from '../lib/api';
import { useSite } from '../lib/useSite';
import { useAdmin } from './auth';
import { useNotice, useSessionExpiry } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: 'chart', end: true },
  { to: '/admin/courses', label: 'Courses & PDFs', icon: 'layers' },
  { to: '/admin/reports', label: 'Reports', icon: 'flag' },
  { to: '/admin/settings', label: 'Site settings', icon: 'settings' },
  { to: '/admin/admins', label: 'Admin accounts', icon: 'users' },
  { to: '/admin/account', label: 'Your account', icon: 'key' },
];

/** Moves focus to the page heading after navigating inside the dashboard. */
function useAdminRouteFocus() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);
  return mainRef;
}

export function AdminShell() {
  const admin = useAdmin();
  const site = useSite();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const notify = useNotice();
  const mainRef = useAdminRouteFocus();
  useSessionExpiry();

  const openReports = useQuery({
    queryKey: keys.admin.reports('open'),
    queryFn: () => adminApi.reports('open'),
  });
  const openCount = openReports.data?.length ?? 0;

  const signOut = useMutation({
    mutationFn: adminApi.signOut,
    onSettled: () => {
      queryClient.removeQueries({ queryKey: ['admin'] });
      navigate('/admin/sign-in', { replace: true });
    },
    onError: () => notify('You were already signed out.', 'error'),
  });

  return (
    <div className="admin">
      <a href="#admin-main" className="skip-link">
        Skip to content
      </a>
      <aside className="admin-side on-deep">
        <div className="admin-side__brand">
          <Link to="/admin" className="logo logo--light" aria-label="GeoConnect dashboard">
            <img className="logo__mark" src="/department-logo.svg" alt="" width={40} height={40} />
            <span className="logo__text">
              <span className="logo__name">GeoConnect</span>
              <span className="logo__dept">Dashboard</span>
            </span>
          </Link>
        </div>

        <nav className="admin-nav" aria-label="Dashboard">
          <ul>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className="admin-nav__link">
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  {item.to === '/admin/reports' && openCount > 0 && (
                    <span className="admin-nav__badge" aria-label={`${openCount} open`}>
                      {openCount}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="admin-side__foot">
          <a href="/" className="admin-side__site" target="_blank" rel="noopener">
            <Icon name="external" /> View the student site
          </a>
          <div className="admin-side__user">
            <span className="admin-side__avatar" aria-hidden="true">
              {admin.fullName.trim().charAt(0).toUpperCase() || 'A'}
            </span>
            <span className="admin-side__who">
              <strong>{admin.fullName}</strong>
              <span>{admin.isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
            </span>
            <button
              type="button"
              className="icon-button admin-side__signout"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
              aria-label="Sign out"
              title="Sign out"
            >
              <Icon name="logout" />
            </button>
          </div>
          <p className="admin-side__dept">{site.departmentName}</p>
        </div>
      </aside>

      <main id="admin-main" className="admin-main" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
