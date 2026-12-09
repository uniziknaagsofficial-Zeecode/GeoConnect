import { useMutation, useQuery } from '@tanstack/react-query';
import { useId, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  MATERIAL_KINDS,
  MATERIAL_KIND_LABELS,
  type AdminCourseDetail,
  type MaterialKind,
} from '../../../shared/types';
import { Button, ButtonAnchor } from '../components/Button';
import { Icon } from '../components/Icon';
import { usePreview } from '../components/preview/PreviewContext';
import { adminApi, keys } from '../lib/api';
import { formatBytes, formatDate, formatNumber, pagesLabel, plural } from '../lib/format';
import { Card, ConfirmDialog, FormError, useInvalidateContent, useNotice } from './ui';

type AdminMaterial = AdminCourseDetail['materials'][number];

const DEFAULT_LIMITS = { maxFileBytes: 50 * 1024 * 1024, maxFiles: 20 };

function useUploadLimits() {
  const limits = useQuery({ queryKey: keys.admin.limits, queryFn: adminApi.limits, staleTime: Infinity });
  return limits.data ?? DEFAULT_LIMITS;
}

const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

function titleFromName(name: string) {
  return name
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function Progress({ fraction, label }: { fraction: number; label: string }) {
  const percent = Math.round(fraction * 100);
  return (
    <div className="upload-progress">
      <div
        className="progress"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <span className="upload-progress__text">{percent < 100 ? `${percent}%` : 'Checking the PDF…'}</span>
    </div>
  );
}

// ---------- Uploading new PDFs ----------

interface Pending {
  key: string;
  file: File;
  error?: string;
}

function UploadPanel({ course }: { course: AdminCourseDetail }) {
  const limits = useUploadLimits();
  const [pending, setPending] = useState<Pending[]>([]);
  const [kind, setKind] = useState<MaterialKind>('notes');
  const [title, setTitle] = useState('');
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const invalidate = useInvalidateContent();
  const notify = useNotice();
  const ids = { input: useId(), kind: useId(), title: useId(), hint: useId() };

  const valid = pending.filter((item) => !item.error);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    // Copy now: a FileList is live, and clearing the input afterwards empties it
    // before React runs the state update below.
    const files = Array.from(list);
    setPending((current) => {
      const next = [...current];
      for (const file of files) {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (next.some((item) => item.key === key)) continue;
        let error: string | undefined;
        if (!isPdf(file)) error = 'Not a PDF';
        else if (file.size > limits.maxFileBytes) error = `Over ${formatBytes(limits.maxFileBytes)}`;
        else if (next.filter((item) => !item.error).length >= limits.maxFiles) error = `Over ${limits.maxFiles} files`;
        next.push({ key, file, error });
      }
      return next;
    });
    upload.reset();
  };

  const upload = useMutation({
    mutationFn: () =>
      adminApi.uploadMaterials(
        course.id,
        valid.map((item) => item.file),
        { kind, title: valid.length === 1 && title.trim() ? title.trim() : undefined },
        setProgress,
      ),
    onSuccess: async (materials) => {
      setPending([]);
      setTitle('');
      notify(`${plural(materials.length, 'PDF')} added to ${course.code}.`);
      await invalidate();
    },
    onSettled: () => setProgress(null),
  });

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (valid.length > 0) upload.mutate();
  };

  return (
    <form className="upload" onSubmit={onSubmit}>
      <div
        className="dropzone"
        data-dragging={dragging || undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <span className="dropzone__icon" aria-hidden="true">
          <Icon name="upload" />
        </span>
        <p className="dropzone__title">Drag PDFs here</p>
        <p className="dropzone__or">or</p>
        <label className="btn btn--secondary btn--sm dropzone__choose" htmlFor={ids.input}>
          <span className="btn__label">Choose files</span>
        </label>
        <input
          id={ids.input}
          className="visually-hidden"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          aria-describedby={ids.hint}
          disabled={upload.isPending}
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = '';
          }}
        />
        <p className="dropzone__hint" id={ids.hint}>
          PDF only · up to {formatBytes(limits.maxFileBytes)} each · {limits.maxFiles} at a time
        </p>
      </div>

      {pending.length > 0 && (
        <div className="upload__queue">
          <ul className="upload__files" aria-label="Files to upload">
            {pending.map((item) => (
              <li key={item.key} className="upload__file" data-invalid={item.error ? true : undefined}>
                <Icon name="file" />
                <span className="upload__name">{item.file.name}</span>
                <span className="upload__size">{formatBytes(item.file.size)}</span>
                {item.error && <span className="tag tag--warn">{item.error}</span>}
                <button
                  type="button"
                  className="icon-button icon-button--sm"
                  onClick={() => setPending((current) => current.filter((other) => other.key !== item.key))}
                  aria-label={`Remove ${item.file.name}`}
                  disabled={upload.isPending}
                >
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>

          {valid.length > 0 && (
            <div className="upload__options">
              <div className="field">
                <label className="field__label" htmlFor={ids.kind}>
                  Type of document
                </label>
                <select
                  id={ids.kind}
                  className="input"
                  value={kind}
                  onChange={(event) => setKind(event.target.value as MaterialKind)}
                  disabled={upload.isPending}
                >
                  {MATERIAL_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {MATERIAL_KIND_LABELS[item]}
                    </option>
                  ))}
                </select>
              </div>
              {valid.length === 1 ? (
                <div className="field">
                  <label className="field__label" htmlFor={ids.title}>
                    Title <span className="field__optional">optional</span>
                  </label>
                  <input
                    id={ids.title}
                    className="input"
                    value={title}
                    placeholder={titleFromName(valid[0]!.file.name)}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={200}
                    disabled={upload.isPending}
                  />
                </div>
              ) : (
                <p className="field__hint upload__titles-hint">
                  Each PDF is titled from its file name. You can rename any of them after uploading.
                </p>
              )}
            </div>
          )}

          {progress !== null && <Progress fraction={progress} label="Upload progress" />}
          <FormError error={upload.error} />

          <div className="form__actions">
            <Button type="submit" icon="upload" busy={upload.isPending} disabled={valid.length === 0}>
              {valid.length === 0 ? 'Nothing to upload' : `Upload ${plural(valid.length, 'PDF')}`}
            </Button>
            <Button variant="ghost" onClick={() => setPending([])} disabled={upload.isPending}>
              Clear
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

// ---------- One existing PDF ----------

function MaterialRow({ material }: { material: AdminMaterial }) {
  const limits = useUploadLimits();
  const openPreview = usePreview();
  const invalidate = useInvalidateContent();
  const notify = useNotice();
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(material.title);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const kindId = useId();

  const rename = useMutation({
    mutationFn: (changes: { title?: string; kind?: MaterialKind }) => adminApi.updateMaterial(material.id, changes),
    onSuccess: async (updated, changes) => {
      setEditing(false);
      notify(changes.kind ? `“${updated.title}” is now listed as ${MATERIAL_KIND_LABELS[updated.kind].toLowerCase()}.` : 'Title saved.');
      await invalidate();
    },
  });

  const replace = useMutation({
    mutationFn: (file: File) => adminApi.replaceMaterialFile(material.id, file, setProgress),
    onSuccess: async (updated) => {
      notify(`Replaced the file for “${updated.title}”. Download counts are kept.`);
      await invalidate();
    },
    onSettled: () => setProgress(null),
  });

  const remove = useMutation({
    mutationFn: () => adminApi.deleteMaterial(material.id),
    onSuccess: async () => {
      setConfirming(false);
      notify(`Deleted “${material.title}”.`);
      await invalidate();
    },
  });

  const onReplaceChosen = (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
    if (!isPdf(file)) return setFileError(`${file.name} is not a PDF.`);
    if (file.size > limits.maxFileBytes) return setFileError(`${file.name} is larger than ${formatBytes(limits.maxFileBytes)}.`);
    replace.mutate(file);
  };

  const onRename = (event: FormEvent) => {
    event.preventDefault();
    const next = titleDraft.trim();
    if (next === material.title) return setEditing(false);
    rename.mutate({ title: next });
  };

  const busy = rename.isPending || replace.isPending || remove.isPending;
  const replaced = material.updatedAt !== material.createdAt;
  const error = fileError ?? (rename.error || replace.error || null);

  return (
    <li className="admin-material" aria-busy={busy || undefined}>
      <span className="material__badge" aria-hidden="true">
        <Icon name="file" />
        PDF
      </span>

      <div className="admin-material__main">
        {editing ? (
          <form className="inline-edit" onSubmit={onRename}>
            <label className="visually-hidden" htmlFor={`${kindId}-title`}>
              Title
            </label>
            <input
              id={`${kindId}-title`}
              className="input"
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setEditing(false);
                  setTitleDraft(material.title);
                }
              }}
              maxLength={200}
              autoFocus
            />
            <Button type="submit" size="sm" icon="check" busy={rename.isPending} disabled={titleDraft.trim().length < 2}>
              Save
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditing(false);
                setTitleDraft(material.title);
              }}
            >
              Cancel
            </Button>
          </form>
        ) : (
          <p className="admin-material__title">{material.title}</p>
        )}

        <p className="admin-material__facts">
          <span className="admin-material__file">{material.fileName}</span>
          <span>{formatBytes(material.sizeBytes)}</span>
          {pagesLabel(material.pageCount) && <span>{pagesLabel(material.pageCount)}</span>}
          <span>
            {replaced ? 'Updated' : 'Added'} {formatDate(replaced ? material.updatedAt : material.createdAt)}
          </span>
        </p>
        <p className="admin-material__stats">
          <span>
            <Icon name="download" /> {plural(material.downloadCount, 'download')}
          </span>
          <span>
            <Icon name="eye" /> {plural(material.viewCount, 'preview')}
          </span>
        </p>

        {progress !== null && <Progress fraction={progress} label={`Replacing ${material.title}`} />}
        {error && <FormError error={typeof error === 'string' ? new Error(error) : error} />}
      </div>

      <div className="admin-material__side">
        <div className="field admin-material__kind">
          <label className="visually-hidden" htmlFor={kindId}>
            Type of document
          </label>
          <select
            id={kindId}
            className="input input--sm"
            value={material.kind}
            onChange={(event) => rename.mutate({ kind: event.target.value as MaterialKind })}
            disabled={busy}
          >
            {MATERIAL_KINDS.map((item) => (
              <option key={item} value={item}>
                {MATERIAL_KIND_LABELS[item]}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-material__actions">
          <Button variant="ghost" size="sm" icon="eye" onClick={() => openPreview(material)}>
            Preview
          </Button>
          <Button variant="ghost" size="sm" icon="edit" onClick={() => setEditing(true)} disabled={busy || editing}>
            Rename
          </Button>
          <Button variant="ghost" size="sm" icon="replace" onClick={() => fileInput.current?.click()} busy={replace.isPending}>
            Replace file
          </Button>
          <ButtonAnchor variant="ghost" size="sm" icon="download" href={material.downloadUrl} download={material.fileName}>
            Download
          </ButtonAnchor>
          <Button variant="ghost" size="sm" icon="trash" className="btn--ghost-danger" onClick={() => setConfirming(true)} disabled={busy}>
            Delete
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,.pdf"
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              onReplaceChosen(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Delete this PDF?"
        confirmLabel="Delete PDF"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onClose={() => {
          setConfirming(false);
          remove.reset();
        }}
      >
        <p>
          <strong>{material.title}</strong> ({material.fileName}) will be removed from the site and its file deleted. Its{' '}
          {plural(material.downloadCount, 'download')} will no longer count towards the statistics. This can’t be undone.
        </p>
        <p className="muted">To swap in a newer version and keep its statistics, use “Replace file” instead.</p>
      </ConfirmDialog>
    </li>
  );
}

// ---------- The whole panel ----------

export function MaterialsManager({ course }: { course: AdminCourseDetail }) {
  const totalDownloads = course.materials.reduce((sum, material) => sum + material.downloadCount, 0);
  return (
    <Card
      title={
        <>
          Materials <span className="count-badge">{course.materials.length}</span>
        </>
      }
      actions={
        course.materials.length > 0 && (
          <span className="admin-card__meta">{formatNumber(totalDownloads)} downloads in total</span>
        )
      }
      className="materials-card"
      id="materials"
    >
      <UploadPanel course={course} />
      {course.materials.length === 0 ? (
        <p className="muted admin-empty-line">No PDFs yet. Until you upload some, students see “No materials uploaded yet” on this course’s page.</p>
      ) : (
        <ul className="admin-materials" aria-label={`PDFs for ${course.code}`}>
          {course.materials.map((material) => (
            <MaterialRow key={material.id} material={material} />
          ))}
        </ul>
      )}
    </Card>
  );
}
