import { useMutation } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { REPORT_KINDS, REPORT_KIND_LABELS, type ReportKind } from '../../../shared/types';
import { PageHero } from '../components/Blocks';
import { Button } from '../components/Button';
import { Icon, type IconName } from '../components/Icon';
import { ApiError, api } from '../lib/api';
import { useSeo } from '../lib/useSeo';
import { useSite } from '../lib/useSite';

const KIND_HINTS: Record<ReportKind, string> = {
  broken_link: 'A file won’t open, download or preview.',
  missing_material: 'Notes or a handout for a course aren’t on the site.',
  other: 'A wrong course title, a typo, or anything else.',
};

const UUID = /^[0-9a-f-]{36}$/i;

function ContactDetails() {
  const site = useSite();
  const rows: { icon: IconName; label: string; value: string; href?: string }[] = [];
  if (site.officeAddress) rows.push({ icon: 'pin', label: 'Office', value: site.officeAddress });
  if (site.officeHours) rows.push({ icon: 'clock', label: 'Office hours', value: site.officeHours });
  if (site.contactEmail) rows.push({ icon: 'mail', label: 'Email', value: site.contactEmail, href: `mailto:${site.contactEmail}` });
  if (site.contactPhone)
    rows.push({ icon: 'phone', label: 'Phone', value: site.contactPhone, href: `tel:${site.contactPhone.replace(/[^\d+]/g, '')}` });

  return (
    <div className="contact-details">
      <h2 className="display display-heading">Department office</h2>
      <p className="contact-details__name">
        {site.departmentName}
        {site.universityName && <span className="muted">{site.universityName}</span>}
      </p>
      {rows.length === 0 ? (
        <p className="muted">
          The department’s contact details will be listed here soon. In the meantime, use the form to send a message to the
          site administrators.
        </p>
      ) : (
        <dl className="contact-details__list">
          {rows.map((row) => (
            <div key={row.label}>
              <dt>
                <Icon name={row.icon} /> {row.label}
              </dt>
              <dd>{row.href ? <a href={row.href}>{row.value}</a> : row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export function ContactPage() {
  const [params] = useSearchParams();
  const initialKind = REPORT_KINDS.find((kind) => kind === params.get('kind')) ?? 'broken_link';
  const materialParam = params.get('material');
  const materialId = materialParam && UUID.test(materialParam) ? materialParam : null;

  const [kind, setKind] = useState<ReportKind>(initialKind);
  const [courseCode, setCourseCode] = useState((params.get('course') ?? '').slice(0, 20));
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const ids = { course: useId(), message: useId(), name: useId(), email: useId(), kind: useId() };

  useSeo('Contact and report a problem');

  const report = useMutation({
    mutationFn: () => api.report({ kind, courseCode, materialId, message, name, email, website }),
    onSuccess: () => {
      // The confirmation is shorter than the form: bring it into view and announce it.
      requestAnimationFrame(() => {
        const card = document.getElementById('report');
        card?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        card?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      });
    },
  });

  const serverErrors = report.error instanceof ApiError ? report.error.fields : {};
  const errors = { ...serverErrors, ...clientErrors };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (message.trim().length < 10) found.message = 'Please describe the problem in at least 10 characters.';
    if (email && !/^\S+@\S+\.\S+$/.test(email)) found.email = 'Enter a valid email address, or leave it blank.';
    setClientErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(found.message ? ids.message : ids.email)?.focus();
      return;
    }
    report.mutate();
  };

  const reset = () => {
    report.reset();
    setMessage('');
    setCourseCode('');
  };

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Contact' }]}
        eyebrow="Get in touch"
        title={
          <>
            Contact &amp; <span className="hl">report</span>
          </>
        }
      >
        <p className="lede">
          Found a broken link, or can’t find the notes for a course? Tell us and the department will fix it.
        </p>
      </PageHero>

      <section className="section section--tight">
        <div className="container contact-layout">
          <ContactDetails />

          <div className="report-card" id="report">
            {report.isSuccess ? (
              <div className="report-done" role="status">
                <span className="report-done__icon" aria-hidden="true">
                  <Icon name="check" size="2rem" />
                </span>
                <h2 className="display display-heading" tabIndex={-1}>
                  Thanks, report received
                </h2>
                <p className="muted">
                  The site administrators will look into it. {email ? 'If they need more detail they’ll email you.' : ''}
                </p>
                <Button variant="secondary" onClick={reset}>
                  Send another report
                </Button>
              </div>
            ) : (
              <form className="form" onSubmit={submit} noValidate aria-labelledby="report-title">
                <h2 id="report-title" className="display display-heading">
                  Report a problem
                </h2>

                <fieldset className="field">
                  <legend className="field__label">What’s wrong?</legend>
                  <div className="choice-cards">
                    {REPORT_KINDS.map((option) => (
                      <label key={option} className="choice-card" data-checked={kind === option || undefined}>
                        <input
                          type="radio"
                          name="kind"
                          value={option}
                          checked={kind === option}
                          onChange={() => setKind(option)}
                        />
                        <span className="choice-card__title">{REPORT_KIND_LABELS[option]}</span>
                        <span className="choice-card__hint">{KIND_HINTS[option]}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="field">
                  <label htmlFor={ids.course} className="field__label">
                    Course code <span className="field__optional">optional</span>
                  </label>
                  <input
                    id={ids.course}
                    className="input"
                    value={courseCode}
                    maxLength={20}
                    placeholder="e.g. GPH 201"
                    onChange={(event) => setCourseCode(event.target.value)}
                    aria-invalid={Boolean(errors.courseCode) || undefined}
                  />
                  {materialId && <p className="field__hint">This report is about a specific file you were viewing.</p>}
                  {errors.courseCode && <p className="field__error">{errors.courseCode}</p>}
                </div>

                <div className="field">
                  <label htmlFor={ids.message} className="field__label">
                    Details
                  </label>
                  <textarea
                    id={ids.message}
                    className="input textarea"
                    rows={5}
                    value={message}
                    maxLength={2000}
                    placeholder={
                      kind === 'missing_material'
                        ? 'Which material is missing? e.g. “Week 6 lecture slides for GPH 201”.'
                        : 'What happened? Which file, and what did you see?'
                    }
                    onChange={(event) => setMessage(event.target.value)}
                    aria-invalid={Boolean(errors.message) || undefined}
                    aria-describedby={errors.message ? `${ids.message}-error` : undefined}
                    required
                  />
                  {errors.message && (
                    <p className="field__error" id={`${ids.message}-error`}>
                      {errors.message}
                    </p>
                  )}
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor={ids.name} className="field__label">
                      Your name <span className="field__optional">optional</span>
                    </label>
                    <input
                      id={ids.name}
                      className="input"
                      value={name}
                      maxLength={120}
                      autoComplete="name"
                      onChange={(event) => setName(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={ids.email} className="field__label">
                      Email <span className="field__optional">optional, for a reply</span>
                    </label>
                    <input
                      id={ids.email}
                      className="input"
                      type="email"
                      value={email}
                      maxLength={200}
                      autoComplete="email"
                      onChange={(event) => setEmail(event.target.value)}
                      aria-invalid={Boolean(errors.email) || undefined}
                      aria-describedby={errors.email ? `${ids.email}-error` : undefined}
                    />
                    {errors.email && (
                      <p className="field__error" id={`${ids.email}-error`}>
                        {errors.email}
                      </p>
                    )}
                  </div>
                </div>

                {/* Hidden from people; bots that fill every field get filtered out. */}
                <div className="honeypot" aria-hidden="true">
                  <label>
                    Website
                    <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
                  </label>
                </div>

                {report.isError && !Object.keys(serverErrors).length && (
                  <p className="form__error" role="alert">
                    <Icon name="alert" /> {report.error.message}
                  </p>
                )}

                <div className="form__actions">
                  <Button type="submit" icon="arrowRight" iconAfter busy={report.isPending}>
                    Send report
                  </Button>
                  <p className="form__note muted">Reports go to the site administrators only.</p>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
