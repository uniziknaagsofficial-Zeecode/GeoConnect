import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { SiteSettings } from '../../../shared/types';
import { Button } from '../components/Button';
import { ErrorState, LoadingState } from '../components/States';
import { adminApi, keys } from '../lib/api';
import { useSeo } from '../lib/useSeo';
import { AdminPageHeader, Card, FormError, TextAreaField, TextField, fieldErrors, useInvalidateContent, useNotice } from './ui';

function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const invalidate = useInvalidateContent();
  const notify = useNotice();

  const save = useMutation({
    mutationFn: () => adminApi.saveSettings(values),
    onSuccess: async (stored) => {
      setValues(stored);
      setSaved(stored);
      notify('Site settings saved. The public pages now show the new details.');
      await invalidate();
    },
  });

  const set = (key: keyof SiteSettings) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  const dirty = (Object.keys(values) as (keyof SiteSettings)[]).some((key) => values[key].trim() !== saved[key].trim());
  const errors = fieldErrors(save.error);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form className="form settings-form" onSubmit={onSubmit} noValidate>
      <Card title="Department">
        <div className="form">
          <div className="field-row">
            <TextField
              label="Department name"
              value={values.departmentName}
              onChange={set('departmentName')}
              error={errors.departmentName}
              hint="Shown under the GeoConnect logo and in page titles."
              maxLength={160}
              required
            />
            <TextField
              label="University"
              optional
              value={values.universityName}
              onChange={set('universityName')}
              error={errors.universityName}
              hint="Shown in the footer and on the Contact page."
              maxLength={160}
            />
          </div>
        </div>
      </Card>

      <Card title="Contact details">
        <div className="form">
          <p className="muted">Shown on the Contact page and in the footer. Leave a field empty to hide it.</p>
          <div className="field-row">
            <TextField
              label="Email address"
              optional
              type="email"
              value={values.contactEmail}
              onChange={set('contactEmail')}
              error={errors.contactEmail}
              placeholder="geophysics@university.edu"
            />
            <TextField
              label="Phone"
              optional
              type="tel"
              value={values.contactPhone}
              onChange={set('contactPhone')}
              error={errors.contactPhone}
              maxLength={60}
            />
          </div>
          <TextAreaField
            label="Office address"
            optional
            rows={3}
            value={values.officeAddress}
            onChange={set('officeAddress')}
            error={errors.officeAddress}
            maxLength={300}
          />
          <TextField
            label="Office hours"
            optional
            value={values.officeHours}
            onChange={set('officeHours')}
            error={errors.officeHours}
            placeholder="Monday to Friday, 9:00 to 16:00"
            maxLength={160}
          />
        </div>
      </Card>

      {save.isError && Object.keys(errors).length === 0 && <FormError error={save.error} />}
      <div className="form__actions settings-form__actions">
        <Button type="submit" icon="check" busy={save.isPending} disabled={!dirty}>
          Save settings
        </Button>
        {dirty ? (
          <Button variant="ghost" onClick={() => setValues(saved)} disabled={save.isPending}>
            Discard changes
          </Button>
        ) : (
          <span className="form__note muted">All changes saved.</span>
        )}
      </div>
    </form>
  );
}

export function SettingsPage() {
  const settings = useQuery({ queryKey: keys.admin.settings, queryFn: adminApi.settings });
  useSeo('Site settings');
  return (
    <>
      <AdminPageHeader eyebrow="Site" title="Site settings">
        <p>The department details students see on the site.</p>
      </AdminPageHeader>
      {settings.isPending ? (
        <LoadingState label="Loading settings" />
      ) : settings.isError ? (
        <ErrorState error={settings.error} title="Could not load the settings" onRetry={() => settings.refetch()} />
      ) : (
        <SettingsForm initial={settings.data} />
      )}
    </>
  );
}
