import type { ReactNode } from 'react';
import { ApiError } from '../lib/api';
import { Button } from './Button';
import { Icon } from './Icon';
import { SeismicLoader } from './Seismic';

export function LoadingState({ label = 'Loading', className }: { label?: string; className?: string }) {
  return (
    <div className={['state state--loading', className].filter(Boolean).join(' ')}>
      <SeismicLoader label={label} />
    </div>
  );
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return 'Something went wrong.';
}

export function ErrorState({
  error,
  title = 'Something went wrong',
  onRetry,
  className,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={['state state--error', className].filter(Boolean).join(' ')} role="alert">
      <span className="state__icon" aria-hidden="true">
        <Icon name="alert" />
      </span>
      <div className="state__body">
        <p className="state__title">{title}</p>
        <p className="state__text">{errorMessage(error)}</p>
        {onRetry && (
          <Button variant="secondary" size="sm" icon="replace" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={['state state--empty', className].filter(Boolean).join(' ')}>
      <svg className="state__flatline" viewBox="0 0 200 24" aria-hidden="true" focusable="false">
        <path d="M0 12h70l6-6 6 12 6-6h112" />
      </svg>
      <p className="state__title">{title}</p>
      {children && <div className="state__text">{children}</div>}
      {action && <div className="state__action">{action}</div>}
    </div>
  );
}

/** Placeholder rows shown while a list loads. */
export function SkeletonList({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={['skeleton-list', className].filter(Boolean).join(' ')} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div className="skeleton-row" key={i} style={{ '--i': i } as React.CSSProperties}>
          <span className="skeleton skeleton--tag" />
          <span className="skeleton skeleton--line" />
          <span className="skeleton skeleton--short" />
        </div>
      ))}
    </div>
  );
}
