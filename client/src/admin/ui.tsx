import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { Button } from '../components/Button';
import { Icon, type IconName } from '../components/Icon';
import { ApiError, keys } from '../lib/api';

// ---------- Page header ----------

export function AdminPageHeader({
  eyebrow,
  title,
  children,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="admin-head">
      <div className="admin-head__text">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="display admin-head__title">{title}</h1>
        {children && <div className="admin-head__desc">{children}</div>}
      </div>
      {actions && <div className="admin-head__actions">{actions}</div>}
    </header>
  );
}

export function Card({
  title,
  actions,
  children,
  className,
  id,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section className={['admin-card', className].filter(Boolean).join(' ')} id={id}>
      {(title || actions) && (
        <div className="admin-card__head">
          {title && <h2 className="admin-card__title">{title}</h2>}
          {actions && <div className="admin-card__actions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// ---------- Form fields ----------

interface FieldShellProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
}

/** Label, hint and error around one control, wired up for screen readers. */
function FieldShell({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: FieldShellProps & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
        {optional && <span className="field__optional">optional</span>}
      </label>
      {children}
      {hint && (
        <p className="field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field__error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function controlProps(id: string, { error, hint }: Pick<FieldShellProps, 'error' | 'hint'>) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
  };
}

export function TextField({
  label,
  error,
  hint,
  optional,
  action,
  ...input
}: FieldShellProps & InputHTMLAttributes<HTMLInputElement> & { action?: ReactNode }) {
  const id = useId();
  const control = <input className="input" {...controlProps(id, { error, hint })} {...input} />;
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      {action ? (
        <div className="input-action input-action--wide">
          {control}
          {action}
        </div>
      ) : (
        control
      )}
    </FieldShell>
  );
}

/** A small button that sits inside the right end of a TextField, via its `action` prop. */
export function FieldButton({ icon, children, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName }) {
  return (
    <button type="button" className="input-action__button" {...button}>
      <Icon name={icon} />
      <span>{children}</span>
    </button>
  );
}

/** A password input with a Show/Hide button, so people can check what they typed. */
export function PasswordField({
  label,
  error,
  hint,
  optional,
  ...input
}: FieldShellProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      <div className="input-action">
        <input
          className="input"
          type={visible ? 'text' : 'password'}
          spellCheck={false}
          autoCapitalize="off"
          {...controlProps(id, { error, hint })}
          {...input}
        />
        <button
          type="button"
          className="input-action__button"
          onClick={() => setVisible((current) => !current)}
          aria-controls={id}
          aria-pressed={visible}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} />
          <span aria-hidden="true">{visible ? 'Hide' : 'Show'}</span>
        </button>
      </div>
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  optional,
  ...input
}: FieldShellProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      <textarea className="input textarea" {...controlProps(id, { error, hint })} {...input} />
    </FieldShell>
  );
}

/** A form-level error, e.g. from the server. Field errors are shown next to their fields instead. */
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <p className="form__error" role="alert">
      <Icon name="alert" /> {message}
    </p>
  );
}

export function fieldErrors(error: unknown): Record<string, string> {
  return error instanceof ApiError ? error.fields : {};
}

// ---------- Confirm dialog ----------

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  error?: unknown;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
    >
      <div className="confirm__body">
        <span className="confirm__icon" aria-hidden="true">
          <Icon name="trash" />
        </span>
        <h2 className="confirm__title" id={titleId}>
          {title}
        </h2>
        <div className="confirm__text">{children}</div>
        <FormError error={error} />
      </div>
      <div className="confirm__actions">
        <Button variant="secondary" onClick={onClose} disabled={busy} autoFocus>
          Cancel
        </Button>
        <Button variant="danger" icon="trash" onClick={onConfirm} busy={busy}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}

// ---------- Toast notices ----------

type Tone = 'success' | 'error';
interface Notice {
  id: number;
  message: string;
  tone: Tone;
}

const NoticeContext = createContext<(message: string, tone?: Tone) => void>(() => {});

export function useNotice() {
  return useContext(NoticeContext);
}

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const next = useRef(0);

  const dismiss = useCallback((id: number) => setNotices((list) => list.filter((notice) => notice.id !== id)), []);

  const notify = useCallback(
    (message: string, tone: Tone = 'success') => {
      const id = ++next.current;
      setNotices((list) => [...list.slice(-2), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 4500);
    },
    [dismiss],
  );

  return (
    <NoticeContext.Provider value={notify}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {notices.map((notice) => (
          <div key={notice.id} className={`toast toast--${notice.tone}`}>
            <Icon name={notice.tone === 'success' ? 'check' : 'alert'} />
            <span>{notice.message}</span>
            <button type="button" className="toast__close" onClick={() => dismiss(notice.id)} aria-label="Dismiss">
              <Icon name="close" />
            </button>
          </div>
        ))}
      </div>
    </NoticeContext.Provider>
  );
}

// ---------- Data helpers ----------

/**
 * After content changes, refetch everything that might show it: admin lists,
 * the dashboard and the public pages. The signed-in identity is left alone.
 */
export function invalidateContent(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    predicate: (query) => !(query.queryKey[0] === 'admin' && query.queryKey[1] === 'me'),
  });
}

export function useInvalidateContent() {
  const queryClient = useQueryClient();
  return useCallback(() => invalidateContent(queryClient), [queryClient]);
}

/** If any admin request comes back "not signed in", re-check the session so the gate shows the sign-in page. */
export function useSessionExpiry() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const expired = (error: unknown) => error instanceof ApiError && error.status === 401;
    const recheck = () => queryClient.invalidateQueries({ queryKey: keys.admin.me });

    const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'error') return;
      const [scope, name] = event.query.queryKey as unknown[];
      if (scope === 'admin' && name !== 'me' && expired(event.action.error)) void recheck();
    });
    const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error' && expired(event.action.error)) void recheck();
    });
    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient]);
}

/** Generates a random temporary password, e.g. for a new admin account. */
export function generatePassword(length = 16): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('');
}
