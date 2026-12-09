import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { REPORT_KIND_LABELS, REPORT_STATUSES, type Report, type ReportStatus } from '../../../shared/types';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorState, SkeletonList } from '../components/States';
import { adminApi, keys } from '../lib/api';
import { formatDate, timeAgo } from '../lib/format';
import { useSeo } from '../lib/useSeo';
import { AdminPageHeader, FormError, useInvalidateContent, useNotice } from './ui';

const TABS: { status: ReportStatus | null; label: string }[] = [
  { status: 'open', label: 'Open' },
  { status: 'resolved', label: 'Resolved' },
  { status: null, label: 'All' },
];

function ReportCard({ report }: { report: Report }) {
  const invalidate = useInvalidateContent();
  const notify = useNotice();
  const update = useMutation({
    mutationFn: (status: ReportStatus) => adminApi.setReportStatus(report.id, status),
    onSuccess: async (_result, status) => {
      notify(status === 'resolved' ? 'Report marked as resolved.' : 'Report reopened.');
      await invalidate();
    },
  });

  const code = report.material?.course.code ?? report.courseCode;
  const open = report.status === 'open';

  return (
    <li className="report" data-status={report.status}>
      <div className="report__top">
        <span className="report__kind">
          <Icon name={report.kind === 'broken_link' ? 'alert' : report.kind === 'missing_material' ? 'file' : 'flag'} />
          {REPORT_KIND_LABELS[report.kind]}
        </span>
        <span className={`tag ${open ? 'tag--warn' : 'tag--ok'}`}>
          <Icon name={open ? 'clock' : 'check'} /> {open ? 'Open' : 'Resolved'}
        </span>
        <time className="report__time" dateTime={report.createdAt} title={formatDate(report.createdAt)}>
          {timeAgo(report.createdAt)}
        </time>
      </div>

      {(code || report.material) && (
        <p className="report__subject">
          {code && <strong>{code}</strong>}
          {report.material && (
            <>
              {' '}
              · <span>{report.material.title}</span>
            </>
          )}
        </p>
      )}

      <p className="report__message">{report.message}</p>

      <div className="report__foot">
        <p className="report__from">
          {report.reporterName || report.reporterEmail ? (
            <>
              From {report.reporterName ?? 'a student'}
              {report.reporterEmail && (
                <>
                  {' '}
                  · <a href={`mailto:${report.reporterEmail}`}>{report.reporterEmail}</a>
                </>
              )}
            </>
          ) : (
            <span className="muted">Sent anonymously</span>
          )}
          {!open && report.resolvedAt && <span className="muted"> · resolved {formatDate(report.resolvedAt)}</span>}
        </p>
        <div className="report__actions">
          {report.material && (
            <Link to={`/courses/${report.material.course.slug}`} className="text-link" target="_blank" rel="noopener">
              Course page <Icon name="external" />
            </Link>
          )}
          {open ? (
            <Button size="sm" icon="check" busy={update.isPending} onClick={() => update.mutate('resolved')}>
              Mark resolved
            </Button>
          ) : (
            <Button size="sm" variant="secondary" icon="replace" busy={update.isPending} onClick={() => update.mutate('open')}>
              Reopen
            </Button>
          )}
        </div>
      </div>
      <FormError error={update.error} />
    </li>
  );
}

export function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const param = params.get('status');
  const status: ReportStatus | null =
    param === 'all' ? null : (REPORT_STATUSES.find((item) => item === param) ?? 'open');
  useSeo('Reports');

  const reports = useQuery({
    queryKey: keys.admin.reports(status),
    queryFn: () => adminApi.reports(status),
    placeholderData: keepPreviousData,
  });
  const openCount = useQuery({ queryKey: keys.admin.reports('open'), queryFn: () => adminApi.reports('open') }).data?.length;

  return (
    <>
      <AdminPageHeader eyebrow="Students" title="Reports">
        <p>Broken links, missing materials and other problems students sent from the Contact page.</p>
      </AdminPageHeader>

      <div className="tabs" role="group" aria-label="Show reports">
        {TABS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            className="tabs__tab"
            aria-pressed={status === tab.status}
            onClick={() => setParams(tab.status === 'open' ? {} : { status: tab.status ?? 'all' }, { replace: true })}
          >
            {tab.label}
            {tab.status === 'open' && openCount !== undefined && <span className="tabs__count">{openCount}</span>}
          </button>
        ))}
      </div>

      {reports.isPending ? (
        <SkeletonList rows={3} />
      ) : reports.isError ? (
        <ErrorState error={reports.error} title="Could not load the reports" onRetry={() => reports.refetch()} />
      ) : reports.data.length === 0 ? (
        <EmptyState title={status === 'open' ? 'No open reports' : 'No reports here'}>
          <p>
            {status === 'open'
              ? 'Everything students flagged has been dealt with.'
              : 'Reports appear here when students use the form on the Contact page.'}
          </p>
        </EmptyState>
      ) : (
        <ul className={['reports', reports.isFetching && 'is-refreshing'].filter(Boolean).join(' ')}>
          {reports.data.map((report) => (
            <ReportCard key={report.id} report={report} />
          ))}
        </ul>
      )}
    </>
  );
}
