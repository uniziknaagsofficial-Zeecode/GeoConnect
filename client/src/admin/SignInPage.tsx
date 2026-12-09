import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Photo } from '../components/Photo';
import { SeismicTrace } from '../components/Seismic';
import { LoadingState } from '../components/States';
import { adminApi, keys } from '../lib/api';
import { HERO_PHOTO } from '../lib/images';
import { useSeo } from '../lib/useSeo';
import { useSite } from '../lib/useSite';
import { useSessionQuery } from './auth';
import { FormError, PasswordField, TextField, fieldErrors } from './ui';

/** Only follow ?next= to pages inside the dashboard. */
function safeNext(value: string | null): string {
  return value && value.startsWith('/admin') && !value.startsWith('//') ? value : '/admin';
}

export function SignInPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useSessionQuery();
  const site = useSite();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useSeo('Admin sign in');

  const signIn = useMutation({
    mutationFn: () => adminApi.signIn(email, password),
    onSuccess: (admin) => {
      queryClient.setQueryData(keys.admin.me, admin);
      navigate(next, { replace: true });
    },
    onError: () => setPassword(''),
  });

  if (session.isPending) return <LoadingState label="Checking your session" className="state--page" />;
  if (session.isSuccess) return <Navigate to={next} replace />;

  const errors = fieldErrors(signIn.error);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate();
  };

  return (
    <div className="signin">
      <div className="signin__panel on-deep">
        <div className="signin__media" aria-hidden="true">
          <Photo photo={HERO_PHOTO} sizes="(min-width: 64rem) 45vw, 100vw" eager decorative />
        </div>
        <Link to="/" className="signin__back">
          <Icon name="arrowLeft" /> Back to the site
        </Link>
        <div className="signin__brand">
          <img src="/department-logo.svg" alt="" width={56} height={56} />
          <p className="eyebrow">{site.departmentName}</p>
          <p className="display signin__word" aria-hidden="true">
            Geo
            <br />
            <span className="hl">Connect</span>
          </p>
        </div>
        <SeismicTrace className="signin__trace" seed={7} animate />
        <p className="signin__note">Staff only. Students don’t need an account to view or download materials.</p>
      </div>

      <main className="signin__main">
        <form className="form signin__form" onSubmit={onSubmit} noValidate>
          <div>
            <p className="eyebrow">Dashboard</p>
            <h1 className="display signin__title">Admin sign in</h1>
            <p className="muted">
              One sign-in for the Super Admin and every department admin. Manage courses, upload PDFs and see what students
              are using.
            </p>
          </div>

          {signIn.isError && !errors.email && !errors.password && <FormError error={signIn.error} />}

          <TextField
            label="Email address"
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
            required
            autoFocus
          />
          <PasswordField
            label="Password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
            required
          />
          <Button type="submit" size="lg" icon="arrowRight" iconAfter busy={signIn.isPending} block>
            Sign in
          </Button>
          <div className="signin__help">
            <p>
              <strong>New admin?</strong> Use the email address and temporary password the Super Admin gave you, then change
              the password under “Your account”.
            </p>
            <p>
              <strong>Forgotten your password?</strong> Ask the Super Admin to reset it from “Admin accounts”.
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
