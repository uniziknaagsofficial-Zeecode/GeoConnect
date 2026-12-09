import { ButtonLink } from '../components/Button';
import { EmptyState } from '../components/States';
import { useSeo } from '../lib/useSeo';
import { AdminPageHeader } from './ui';

export function AdminNotFound() {
  useSeo('Page not found');
  return (
    <>
      <AdminPageHeader eyebrow="Dashboard" title="Page not found" />
      <EmptyState
        title="There’s no dashboard page at this address."
        action={
          <ButtonLink to="/admin" icon="arrowLeft">
            Back to the overview
          </ButtonLink>
        }
      />
    </>
  );
}
