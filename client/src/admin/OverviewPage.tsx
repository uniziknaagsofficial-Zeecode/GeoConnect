import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { REPORT_KIND_LABELS, type AdminStats } from '../../../shared/types';
import { ButtonLink } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { adminApi, keys } from '../lib/api';
import { formatNumber, plural, timeAgo } from '../lib/format';
import { useSeo } from '../lib/useSeo';
import { ActivityChart } from './ActivityChart';
import { useAdmin } from './auth';
import { AdminPageHeader, Card } from './ui';

function StatTile({
  label,
  value,
  note,
  to,
  alert,
}: {
  label: string;
  value: number;
  note?: ReactNode;
  to?: string;
  alert?: string;
}) {
  const body = (
    <>
      <p className="stat__label">{label}</p>
      <p className="stat__value">{formatNumber(value)}</p>
      {alert ? (
        <p className="stat__alert">
          <Icon name="alert" /> {alert}
        </p>
      ) : (
        note && <p className="stat__note">{note}</p>
      )}
      {to && <Icon name="arrowUpRight" className="stat__arrow" />}
    </>
  );
  return (
    <li className="stat">
      {to ? (
        <Link to={to} className="stat__body stat__link">
          {body}
        </Link>
      ) : (
        <div className="stat__body">{body}</div>
      )}
    </li>
  );
}

function LevelTable({ rows }: { rows: AdminStats['byLevel'] }) {
  const max = Math.max(1, ...rows.map((row) => row.downloads));
  return (
    <table className="data-table level-table">
      <thead>
        <tr>
          <th scope="col">Level</th>
          <th scope="col" className="num">
            Courses
          </th>
          <th scope="col" className="num">
            PDFs
          </th>
          <th scope="col" className="level-table__downloads">
            Downloads, all time
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.level}>
            <th scope="row">
              <Link to={`/admin/courses?level=${row.level}`}>{row.level} Level</Link>
            </th>
            <td className="num">{formatNumber(row.courses)}</td>
            <td className="num">{formatNumber(row.materials)}</td>
            <td>
              <span className="bar-cell">
                <span className="bar-cell__track" aria-hidden="true">
                  {row.downloads > 0 && (
                    <span className="bar-cell__bar" style={{ width: `${(row.downloads / max) * 100}%` }} />
                  )}
                </span>
                <span className="bar-cell__value">{formatNumber(row.downloads)}</span>
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TopMaterials({ rows }: { rows: AdminStats['topMaterials'] }) {
  if (rows.length === 0) {
    return <p className="muted admin-empty-line">Nothing has been downloaded or previewed yet.</p>;
  }
  return (
    <table className="data-table top-table">
      <thead>
        <tr>
          <th scope="col">Document</th>
          <th scope="col" className="num">
            Downloads
          </th>
          <th scope="col" className="num">
            Previews
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row">
              <Link to={`/admin/courses/${row.courseId}`} className="top-table__doc">
                <span className="top-table__code">{row.course.code}</span>
                <span className="top-table__title">{row.title}</span>
              </Link>
            </th>
            <td className="num">{formatNumber(row.downloads)}</td>
            <td className="num">{formatNumber(row.views)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OpenReports() {
  const reports = useQuery({ queryKey: keys.admin.reports('open'), queryFn: () => adminApi.reports('open') });
  if (reports.isPending) return <LoadingState label="Loading reports" />;
  if (reports.isError) return <ErrorState error={reports.error} onRetry={() => reports.refetch()} />;
  if (reports.data.length === 0) {
    return <p className="muted admin-empty-line">No open reports. Anything students flag will appear here.</p>;
  }
  return (
    <ul className="mini-reports">
      {reports.data.slice(0, 4).map((report) => (
        <li key={report.id}>
          <Link to="/admin/reports" className="mini-report">
            <span className="mini-report__kind">
              <Icon name="flag" /> {REPORT_KIND_LABELS[report.kind]}
              {(report.material?.course.code ?? report.courseCode) && (
                <strong> · {report.material?.course.code ?? report.courseCode}</strong>
              )}
            </span>
            <span className="mini-report__message">{report.message}</span>
            <span className="mini-report__time">{timeAgo(report.createdAt)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function OverviewPage() {
  const admin = useAdmin();
  const stats = useQuery({ queryKey: keys.admin.stats, queryFn: adminApi.stats });
  useSeo('Dashboard');

  return (
    <>
      <AdminPageHeader
        eyebrow="Dashboard"
        title="Overview"
        actions={
          <ButtonLink to="/admin/courses/new" icon="plus">
            New course
          </ButtonLink>
        }
      >
        <p>Signed in as {admin.fullName}. Here’s how students are using GeoConnect.</p>
      </AdminPageHeader>

      {stats.isPending ? (
        <LoadingState label="Loading statistics" />
      ) : stats.isError ? (
        <ErrorState error={stats.error} title="Could not load the statistics" onRetry={() => stats.refetch()} />
      ) : (
        <div className="overview">
          <ul className="stats" aria-label="Key figures">
            <StatTile
              label="Downloads"
              value={stats.data.last30Days.downloads}
              note={`Last 30 days · ${formatNumber(stats.data.totals.downloads)} all time`}
            />
            <StatTile
              label="Previews"
              value={stats.data.last30Days.views}
              note={`Last 30 days · ${formatNumber(stats.data.totals.views)} all time`}
            />
            <StatTile label="Courses" value={stats.data.totals.courses} note="Across four levels" to="/admin/courses" />
            <StatTile
              label="PDF materials"
              value={stats.data.totals.materials}
              note={stats.data.totals.materials === 0 ? 'Upload from a course page' : 'Ready to view and download'}
              to="/admin/courses"
            />
            <StatTile
              label="Open reports"
              value={stats.data.totals.openReports}
              note="Nothing waiting"
              alert={stats.data.totals.openReports > 0 ? 'Needs attention' : undefined}
              to="/admin/reports"
            />
          </ul>

          <Card
            title="Downloads and previews"
            actions={<span className="admin-card__meta">Last 30 days</span>}
            className="overview__chart"
          >
            {stats.data.totals.materials === 0 ? (
              <EmptyState title="No activity yet">
                <p>Once PDFs are uploaded, daily downloads and previews will show here.</p>
              </EmptyState>
            ) : (
              <ActivityChart daily={stats.data.daily} refreshing={stats.isFetching} />
            )}
          </Card>

          <div className="overview__grid">
            <Card title="By level" actions={<span className="admin-card__meta">{plural(stats.data.totals.courses, 'course')}</span>}>
              <LevelTable rows={stats.data.byLevel} />
            </Card>
            <Card title="Most downloaded">
              <TopMaterials rows={stats.data.topMaterials} />
            </Card>
          </div>

          <Card
            title="Latest reports"
            actions={
              <Link to="/admin/reports" className="text-link">
                All reports <Icon name="arrowRight" />
              </Link>
            }
          >
            <OpenReports />
          </Card>
        </div>
      )}
    </>
  );
}
