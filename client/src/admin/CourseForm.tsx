import { useMutation } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { LEVELS, SEMESTERS, SEMESTER_LABELS, levelFromCode, type AdminCourse, type Level, type Semester } from '../../../shared/types';
import { Button } from '../components/Button';
import { Select } from '../components/Select';
import { adminApi, type CourseFormInput } from '../lib/api';
import { FormError, TextAreaField, TextField, fieldErrors, useInvalidateContent, useNotice } from './ui';

export function CourseForm({ course, onSaved }: { course?: AdminCourse; onSaved?: (course: AdminCourse) => void }) {
  const [code, setCode] = useState(course?.code ?? '');
  const [title, setTitle] = useState(course?.title ?? '');
  const [description, setDescription] = useState(course?.description ?? '');
  const [level, setLevel] = useState<Level | null>(course?.level ?? null);
  const [levelTouched, setLevelTouched] = useState(Boolean(course));
  const [semester, setSemester] = useState<Semester | null>(course?.semester ?? null);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const invalidate = useInvalidateContent();
  const notify = useNotice();
  const ids = { level: useId(), semester: useId() };

  const input: CourseFormInput | null = level
    ? { code: code.trim(), title: title.trim(), description: description.trim(), level, semester }
    : null;

  const dirty =
    !course ||
    code.trim() !== course.code ||
    title.trim() !== course.title ||
    description.trim() !== (course.description ?? '') ||
    level !== course.level ||
    semester !== course.semester;

  const save = useMutation({
    mutationFn: (values: CourseFormInput) =>
      course ? adminApi.updateCourse(course.id, values) : adminApi.createCourse(values),
    onSuccess: async (saved) => {
      // Show the stored values, e.g. "gph101" comes back as "GPH 101".
      setCode(saved.code);
      setTitle(saved.title);
      setDescription(saved.description ?? '');
      setLevel(saved.level);
      setSemester(saved.semester);
      await invalidate();
      notify(course ? `${saved.code} saved.` : `${saved.code} created. Now add its PDFs.`);
      onSaved?.(saved);
    },
  });

  const onCodeChange = (value: string) => {
    setCode(value);
    // Suggest the level from the first digit of the code until someone picks one.
    if (!levelTouched) setLevel(levelFromCode(value));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!code.trim()) errors.code = 'Enter a course code.';
    if (title.trim().length < 3) errors.title = 'Enter the course title.';
    if (!level) errors.level = 'Choose the level this course belongs to.';
    setClientErrors(errors);
    if (Object.keys(errors).length > 0 || !input) return;
    save.mutate(input);
  };

  const errors = { ...fieldErrors(save.error), ...clientErrors };
  const hasFieldErrors = Object.keys(fieldErrors(save.error)).length > 0;

  return (
    <form className="form course-form" onSubmit={onSubmit} noValidate>
      <div className="field-row field-row--code">
        <TextField
          label="Course code"
          placeholder="GPH 101"
          value={code}
          onChange={(event) => onCodeChange(event.target.value)}
          error={errors.code}
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          required
        />
        <div className="field">
          <label className="field__label" htmlFor={ids.semester}>
            Semester <span className="field__optional">optional</span>
          </label>
          <Select
            id={ids.semester}
            label="Semester"
            className="input"
            value={semester ? String(semester) : ''}
            options={[
              { value: '', text: 'Not set' },
              ...SEMESTERS.map((item) => ({ value: String(item), text: SEMESTER_LABELS[item] })),
            ]}
            onChange={(value) => setSemester(value ? (Number(value) as Semester) : null)}
          />
        </div>
      </div>

      <fieldset className="field">
        <legend className="field__label" id={ids.level}>
          Level
        </legend>
        <div className="segmented" role="radiogroup" aria-labelledby={ids.level}>
          {LEVELS.map((item) => (
            <label key={item} className="segmented__option" data-checked={level === item || undefined}>
              <input
                type="radio"
                name="level"
                value={item}
                checked={level === item}
                onChange={() => {
                  setLevel(item);
                  setLevelTouched(true);
                }}
              />
              {item}
            </label>
          ))}
        </div>
        {errors.level && <p className="field__error">{errors.level}</p>}
      </fieldset>

      <TextField
        label="Course title"
        placeholder="Introduction to Geophysics"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        error={errors.title}
        maxLength={160}
        required
      />
      <TextAreaField
        label="Short description"
        optional
        hint="One or two sentences shown on the course page and in search results."
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        error={errors.description}
        maxLength={1000}
        rows={4}
      />

      {save.isError && !hasFieldErrors && <FormError error={save.error} />}

      <div className="form__actions">
        <Button type="submit" icon={course ? 'check' : 'plus'} busy={save.isPending} disabled={!dirty}>
          {course ? 'Save changes' : 'Create course'}
        </Button>
        {course && !dirty && <span className="form__note muted">All changes saved.</span>}
      </div>
    </form>
  );
}
