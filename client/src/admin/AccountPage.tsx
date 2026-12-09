import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { adminApi } from '../lib/api';
import { useSeo } from '../lib/useSeo';
import { useAdmin } from './auth';
import { AdminPageHeader, Card, FormError, PasswordField, fieldErrors, useNotice } from './ui';

export function AccountPage() {
  const admin = useAdmin();
  const notify = useNotice();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  useSeo('Your account');

  const change = useMutation({
    mutationFn: () => adminApi.changePassword(current, next),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setConfirm('');
      notify('Password changed. Any other devices signed in to your account have been signed out.');
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!current) errors.currentPassword = 'Enter your current password.';
    if (next.length < 12) errors.newPassword = 'Use at least 12 characters.';
    else if (next === current) errors.newPassword = 'Choose a password you aren’t using now.';
    if (confirm !== next) errors.confirm = 'The two new passwords don’t match.';
    setClientErrors(errors);
    if (Object.keys(errors).length === 0) change.mutate();
  };

  const serverErrors = fieldErrors(change.error);
  const errors = { ...serverErrors, ...clientErrors };

  return (
    <>
      <AdminPageHeader eyebrow="You" title="Your account" />
      <div className="account-grid">
        <Card title="Signed in as">
          <dl className="details-list">
            <div>
              <dt>Name</dt>
              <dd>{admin.fullName}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{admin.email}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>
                {admin.isSuperAdmin
                  ? 'Super Admin: can also add and suspend admin accounts'
                  : 'Admin: can manage courses, PDFs, reports and settings'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Change password">
          <form className="form" onSubmit={onSubmit} noValidate>
            <PasswordField
              label="Current password"
              autoComplete="current-password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              error={errors.currentPassword}
            />
            <PasswordField
              label="New password"
              autoComplete="new-password"
              hint="At least 12 characters. A short sentence is easy to remember and hard to guess."
              value={next}
              onChange={(event) => setNext(event.target.value)}
              error={errors.newPassword}
            />
            <PasswordField
              label="Repeat the new password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              error={errors.confirm}
            />
            {change.isError && Object.keys(serverErrors).length === 0 && <FormError error={change.error} />}
            <div className="form__actions">
              <Button type="submit" icon="key" busy={change.isPending}>
                Change password
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
