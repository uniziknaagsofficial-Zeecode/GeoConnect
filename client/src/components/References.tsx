// Study reference cards: diagrams students can open full screen or download.
import { useEffect, useId, useRef, useState } from 'react';
import type { FieldPhoto, StudyReference } from '../lib/references';
import { ButtonAnchor } from './Button';
import { Icon } from './Icon';
import { Photo } from './Photo';

/** On wide screens cards sit three to a row; these layouts stop a row ending in an empty slot. */
function rowLayout(count: number) {
  if (count === 4) return 'pairs';
  if (count % 3 === 2) return 'lead-pair';
  if (count % 3 === 1 && count > 1) return 'lead-pairs';
  return undefined;
}

export function ReferenceCards({ references }: { references: StudyReference[] }) {
  const [open, setOpen] = useState<StudyReference | null>(null);

  return (
    <>
      <ul
        role="list"
        className={['reference-cards', references.length === 1 && 'reference-cards--single'].filter(Boolean).join(' ')}
        data-layout={rowLayout(references.length)}
      >
        {references.map((reference, i) => (
          <li key={reference.id} className="reference-card" data-reveal style={{ '--i': i } as React.CSSProperties}>
            <button
              type="button"
              className={['reference-card__figure', reference.thumbFit === 'cover' && 'reference-card__figure--cover']
                .filter(Boolean)
                .join(' ')}
              onClick={() => setOpen(reference)}
              aria-label={`View ${reference.title} full screen`}
              data-cursor="View"
            >
              <Photo
                photo={reference.image}
                sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 46vw, 92vw"
                className="reference-card__image"
              />
              <span className="reference-card__zoom" aria-hidden="true">
                <Icon name="zoomIn" />
              </span>
            </button>
            <div className="reference-card__body">
              <h3 className="reference-card__title">{reference.title}</h3>
              <p className="muted">{reference.description}</p>
              {reference.credit && <p className="reference-card__credit">{reference.credit}</p>}
            </div>
            <div className="reference-card__actions">
              <button
                type="button"
                className="text-link"
                onClick={() => setOpen(reference)}
                aria-label={`View ${reference.title} full screen`}
              >
                View <Icon name="arrowRight" />
              </button>
              <a
                className="text-link"
                href={reference.download}
                download={reference.downloadName}
                aria-label={`Download ${reference.title}`}
              >
                Download <Icon name="download" />
              </a>
            </div>
          </li>
        ))}
      </ul>
      {open && <ReferenceViewer reference={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function ReferenceViewer({ reference, onClose }: { reference: StudyReference; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const titleId = useId();

  // Same modal behaviour as the PDF preview: focus moves in, the page behind stops scrolling.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
      if (dialog.open) dialog.close();
      // Put keyboard users back where they were.
      opener?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="preview reference-viewer on-deep"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="preview__panel">
        <header className="preview__bar">
          <div className="preview__info">
            <p className="preview__course">Quick reference</p>
            <h2 id={titleId} className="preview__title">
              {reference.title}
            </h2>
            {reference.credit && <p className="preview__facts">{reference.credit}</p>}
          </div>
          <div className="preview__tools">
            <button
              type="button"
              className="icon-button"
              aria-pressed={zoomed}
              aria-label={zoomed ? 'Fit to screen' : 'Show at full size'}
              title={zoomed ? 'Fit to screen' : 'Show at full size'}
              onClick={() => setZoomed((value) => !value)}
            >
              <Icon name={zoomed ? 'zoomOut' : 'zoomIn'} />
            </button>
            <ButtonAnchor href={reference.download} download={reference.downloadName} size="sm" icon="download">
              Download
            </ButtonAnchor>
            <button ref={closeRef} type="button" className="icon-button preview__close" aria-label="Close" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
        </header>
        <div
          className={['preview__body', 'reference-viewer__body', zoomed && 'is-zoomed'].filter(Boolean).join(' ')}
          style={{ '--zoom-width': `${reference.zoomWidth}px` } as React.CSSProperties}
        >
          <img
            src={reference.large}
            alt={reference.image.alt}
            width={reference.image.width}
            height={reference.image.height}
            className="reference-viewer__image"
            onClick={() => setZoomed((value) => !value)}
          />
        </div>
      </div>
    </dialog>
  );
}

/** Photos of the instruments at work, each credited as its licence asks. */
export function FieldPhotos({ photos }: { photos: FieldPhoto[] }) {
  return (
    <ul role="list" className="field-photos">
      {photos.map((item, i) => (
        <li key={item.id} className="field-photo" data-reveal style={{ '--i': i } as React.CSSProperties}>
          <figure>
            <div className="field-photo__media">
              <Photo
                photo={item.photo}
                sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 46vw, 92vw"
              />
            </div>
            <figcaption className="field-photo__caption">
              <p className="field-photo__method">{item.method}</p>
              <h3 className="field-photo__title">{item.instrument}</h3>
              <p className="field-photo__text">{item.description}</p>
              <p className="field-photo__credit">
                Photo: <a href={item.credit.source}>{item.credit.author}</a>
                {' · '}
                {item.credit.licenceUrl ? <a href={item.credit.licenceUrl}>{item.credit.licence}</a> : item.credit.licence}
                {item.credit.cropped && ' · cropped'}
              </p>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
