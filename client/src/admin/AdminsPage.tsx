import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { AdminAccount } from '../../../shared/types';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ErrorState, SkeletonList } from '../components/States';
import { adminApi, keys } from '../lib/api';
import { formatDate, timeAgo } from '../lib/format';
import { useSeo } from '../lib/useSeo';
import { useAdmin } from './auth';
import {
  AdminPageHeader,
  Card,
  FieldButton,
  FormError,
  TextField,
  fieldErrors,
  generatePassword,
  useInvalidateContent,
  useNotice,
} from './ui';

interface Credentials {
  name: string;
  email: string;
  password: string;
  reason: 'created' | 'reset';
}

/** Shows a new temporary password once, so the Super Admin can pass it on. */
function CredentialsNote({ credentials, onDone }: { credentials: Credentials; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Email: ${credentials.email}\nTemporary password: ${credentials.password}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="credentials" role="status">
      <p className="credentials__title">
        <Icon name="check" />
        {credentials.reason === 'created'
          ? `Account created for ${credentials.name}.`
          : `New temporary password set for ${credentials.name}.`}
      </p>
      <p className="muted">
        Pass these details on privately. They won’t be shown again. {credentials.name.split(' ')[0]} can change the password from
        “Your account” after signing in at <code>/admin</code>.
      </p>
      <dl className="credentials__list">
        <div>
          <dt>Email</dt>
          <dd>{credentials.email}</dd>
        </div>
        <div>
          <dt>Temporary password</dt>
          <dd>
            <code>{credentials.password}</code>
          </dd>
        </div>
      </dl>
      <div className="form__actions">
        <Button size="sm" variant="secondary" icon={copied ? 'check' : 'file'} onClick={copy}>
          {copied ? 'Copied' : 'Copy details'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

function AddAdminForm({ onCreated }: { onCreated: (credentials: Credentials) => void }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(() => generatePassword());
  const invalidate = useInvalidateContent();

  const create = useMutation({
    mutationFn: () => adminApi.createAdmin({ fullName, email, password }),
    onSuccess: async (account) => {
      onCreated({ name: account.fullName, email: account.email, password, reason: 'created' });
      setFullName('');
      setEmail('');
      setPassword(generatePassword());
      await invalidate();
    },
  });
  const errors = fieldErrors(create.error);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <div className="field-row">
        <TextField
          label="Full name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={errors.fullName}
          autoComplete="off"
          maxLength={120}
        />
        <TextField
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
          autoComplete="off"
        />
      </div>
      <div className="password-generate">
        <TextField
          label="Temporary password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="At least 12 characters. They can change it after signing in."
          autoComplete="off"
          spellCheck={false}
          action={
            <FieldButton icon="replace" onClick={() => setPassword(generatePassword())} aria-label="Generate a new password">
              Generate
            </FieldButton>
          }
        />
      </div>
      {create.isError && Object.keys(errors).length === 0 && <FormError error={create.error} />}
      <div className="form__actions">
        <Button type="submit" icon="plus" busy={create.isPending}>
          Add admin
        </Button>
      </div>
    </form>
  );
}

function ResetPasswordDialog({
  account,
  onClose,
  onReset,
}: {
  account: AdminAccount | null;
  onClose: () => void;
  onReset: (credentials: Credentials) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [password, setPassword] = useState(generatePassword());
  const reset = useMutation({
    mutationFn: () => adminApi.resetAdminPassword(account!.id, password),
    onSuccess: () => {
      onReset({ name: account!.fullName, email: account!.email, password, reason: 'reset' });
      onClose();
    },
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (account && !dialog.open) {
      setPassword(generatePassword());
      reset.reset();
      dialog.showModal();
    }
    if (!account && dialog.open) dialog.close();
    // Only react to a different account being chosen.
  }, [account]);

  return (
    <dialog ref={ref} className="confirm" aria-labelledby={titleId} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          reset.mutate();
        }}
      >
        <div className="confirm__body">
          <span className="confirm__icon confirm__icon--neutral" aria-hidden="true">
            <Icon name="key" />
          </span>
          <h2 className="confirm__title" id={titleId}>
            Reset {account?.fullName}’s password?
          </h2>
          <div className="confirm__text">
            <p>They’ll be signed out everywhere and need this temporary password to sign in again.</p>
          </div>
          <div className="password-generate">
            <TextField
              label="New temporary password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={fieldErrors(reset.error).password}
              autoComplete="off"
              spellCheck={false}
              action={
                <FieldButton icon="replace" onClick={() => setPassword(generatePassword())} aria-label="Generate a new password">
                  Generate
                </FieldButton>
              }
            />
          </div>
          {reset.isError && !fieldErrors(reset.error).password && <FormError error={reset.error} />}
        </div>
        <div className="confirm__actions">
          <Button variant="secondary" onClick={onClose} disabled={reset.isPending}>
            Cancel
          </Button>
          <Button type="submit" icon="key" busy={reset.isPending}>
            Reset password
          </Button>
        </div>
      </form>
    </dialog>
  );
}

function AccountRow({
  account,
  canManage,
  onResetPassword,
}: {
  account: AdminAccount;
  canManage: boolean;
  onResetPassword: (account: AdminAccount) => void;
}) {
  const me = useAdmin();
  const notify = useNotice();
  const invalidate = useInvalidateContent();
  const setStatus = useMutation({
    mutationFn: (status: 'active' | 'suspended') => adminApi.setAdminStatus(account.id, status),
    onSuccess: async (updated) => {
      notify(
        updated.status === 'suspended'
          ? `${updated.fullName} is suspended and has been signed out.`
          : `${updated.fullName} can sign in again.`,
      );
      await invalidate();
    },
    onError: (error) => notify(error.message, 'error'),
  });

  const self = account.id === me.id;
  const manageable = canManage && !self && !account.isSuperAdmin;
  const suspended = account.status === 'suspended';

  return (
    <tr data-suspended={suspended || undefined}>
      <th scope="row">
        <span className="person">
          <span className="person__avatar" aria-hidden="true">
            {account.fullName.trim().charAt(0).toUpperCase()}
          </span>
          <span>
            <strong>
              {account.fullName}
              {self && <span className="muted"> (you)</span>}
            </strong>
            <span className="person__email">{account.email}</span>
          </span>
        </span>
      </th>
      <td data-label="Role">{account.isSuperAdmin ? 'Super Admin' : 'Admin'}</td>
      <td data-label="Status">
        <span className={`tag ${suspended ? 'tag--muted' : 'tag--ok'}`}>
          <Icon name={suspended ? 'close' : 'check'} /> {suspended ? 'Suspended' : 'Active'}
        </span>
      </td>
      <td data-label="Last sign-in">
        {account.lastLoginAt ? (
          <time dateTime={account.lastLoginAt} title={formatDate(account.lastLoginAt)}>
            {timeAgo(account.lastLoginAt)}
          </time>
        ) : (
          <span className="muted">Never</span>
        )}
      </td>
      <td className="admins-table__actions">
        {manageable && (
          <>
            <Button variant="ghost" size="sm" icon="key" onClick={() => onResetPassword(account)} disabled={suspended}>
              Reset password
            </Button>
            {suspended ? (
              <Button variant="secondary" size="sm" icon="check" busy={setStatus.isPending} onClick={() => setStatus.mutate('active')}>
                Restore
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                icon="close"
                className="btn--ghost-danger"
                busy={setStatus.isPending}
                onClick={() => setStatus.mutate('suspended')}
              >
                Suspend
              </Button>
            )}
          </>
        )}
      </td>
    </tr>
  );
}

export function AdminsPage() {
  const me = useAdmin();
  const accounts = useQuery({ queryKey: keys.admin.admins, queryFn: adminApi.admins });
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [resetting, setResetting] = useState<AdminAccount | null>(null);
  useSeo('Admin accounts');

  return (
    <>
      <AdminPageHeader eyebrow="Access" title="Admin accounts">
        <p>
          {me.isSuperAdmin
            ? 'Everyone here can manage courses, PDFs, reports and settings. Students never need an account.'
            : 'Only the Super Admin can add, suspend or reset admin accounts.'}
        </p>
      </AdminPageHeader>

      {credentials && <CredentialsNote credentials={credentials} onDone={() => setCredentials(null)} />}

      <Card className="admin-card--flush" title="Accounts">
        {accounts.isPending ? (
          <SkeletonList rows={2} />
        ) : accounts.isError ? (
          <ErrorState error={accounts.error} onRetry={() => accounts.refetch()} />
        ) : (
          <table className="data-table admins-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">Last sign-in</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {accounts.data.map((account) => (
                <AccountRow key={account.id} account={account} canManage={me.isSuperAdmin} onResetPassword={setResetting} />
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {me.isSuperAdmin && (
        <Card title="Add an admin">
          <AddAdminForm onCreated={setCredentials} />
        </Card>
      )}

      <ResetPasswordDialog account={resetting} onClose={() => setResetting(null)} onReset={setCredentials} />
    </>
  );
}
