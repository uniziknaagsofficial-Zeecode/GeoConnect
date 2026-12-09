import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'light' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface StyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  /** Put the icon after the label (default for arrows). */
  iconAfter?: boolean;
  block?: boolean;
}

function classes({ variant = 'primary', size = 'md', block }: StyleProps, extra?: string) {
  return ['btn', `btn--${variant}`, `btn--${size}`, block && 'btn--block', extra].filter(Boolean).join(' ');
}

function Content({ icon, iconAfter, children }: { icon?: IconName; iconAfter?: boolean; children: ReactNode }) {
  return (
    <>
      {icon && !iconAfter && <Icon name={icon} className="btn__icon" />}
      <span className="btn__label">{children}</span>
      {icon && iconAfter && <Icon name={icon} className="btn__icon btn__icon--after" />}
    </>
  );
}

/**
 * Pill buttons with the references' "circle rises from below" hover fill.
 * Button, ButtonLink (in-app routes) and ButtonAnchor (files, external) share one look.
 */
export function Button({
  variant,
  size,
  icon,
  iconAfter,
  block,
  className,
  children,
  busy,
  type = 'button',
  ...rest
}: StyleProps & ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      type={type}
      className={classes({ variant, size, block }, className)}
      aria-busy={busy || undefined}
      {...rest}
      disabled={rest.disabled || busy}
    >
      {busy && <span className="btn__spinner" aria-hidden="true" />}
      <Content icon={busy ? undefined : icon} iconAfter={iconAfter}>
        {children}
      </Content>
    </button>
  );
}

export function ButtonLink({ variant, size, icon, iconAfter, block, className, children, ...rest }: StyleProps & LinkProps) {
  return (
    <Link className={classes({ variant, size, block }, className)} {...rest}>
      <Content icon={icon} iconAfter={iconAfter}>
        {children}
      </Content>
    </Link>
  );
}

export function ButtonAnchor({
  variant,
  size,
  icon,
  iconAfter,
  block,
  className,
  children,
  ...rest
}: StyleProps & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={classes({ variant, size, block }, className)} {...rest}>
      <Content icon={icon} iconAfter={iconAfter}>
        {children}
      </Content>
    </a>
  );
}

/** Woonpact-style text link with a square arrow box. */
export function ArrowLink({ children, className, ...rest }: LinkProps) {
  return (
    <Link className={['arrow-link', className].filter(Boolean).join(' ')} {...rest}>
      <span className="arrow-link__label">{children}</span>
      <span className="arrow-link__box" aria-hidden="true">
        <Icon name="arrowRight" />
      </span>
    </Link>
  );
}
