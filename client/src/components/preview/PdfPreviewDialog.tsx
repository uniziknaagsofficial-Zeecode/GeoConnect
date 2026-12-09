import {
  getDocument,
  GlobalWorkerOptions,
  PasswordException,
  RenderingCancelledException,
  type PDFDocumentProxy,
  type RenderTask,
} from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { MATERIAL_KIND_LABELS, type Material } from '../../../../shared/types';
import { formatBytes, pagesLabel } from '../../lib/format';
import { ButtonAnchor } from '../Button';
import { Icon } from '../Icon';
import { SeismicLoader } from '../Seismic';

GlobalWorkerOptions.workerSrc = workerSrc;

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const MAX_FIT_SCALE = 1.6;
const MAX_CANVAS_PIXELS = 16_000_000;

interface PageSize {
  width: number;
  height: number;
}

function PdfPage({
  doc,
  pageNumber,
  scale,
  fallbackSize,
  root,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  fallbackSize: PageSize;
  root: HTMLElement | null;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<PageSize>(fallbackSize);
  const [visible, setVisible] = useState(false);
  const [rendered, setRendered] = useState(false);

  // Render pages near the viewport; free the canvas memory of pages far away.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || !root) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), {
      root,
      rootMargin: '150% 0px',
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [root]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!visible) {
      canvas.width = 0;
      canvas.height = 0;
      setRendered(false);
      return;
    }
    let task: RenderTask | null = null;
    let cancelled = false;
    void (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        setSize({ width: viewport.width / scale, height: viewport.height / scale });
        let ratio = Math.min(window.devicePixelRatio || 1, 2);
        const pixels = viewport.width * viewport.height * ratio * ratio;
        if (pixels > MAX_CANVAS_PIXELS) ratio *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        task = page.render({
          canvas,
          viewport,
          transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
        });
        await task.promise;
        if (!cancelled) setRendered(true);
      } catch (error) {
        if (!(error instanceof RenderingCancelledException) && !cancelled) console.error(error);
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, scale, visible]);

  const width = Math.floor(size.width * scale);
  const height = Math.floor(size.height * scale);
  return (
    <div
      ref={wrapperRef}
      className="pdf-page"
      data-page={pageNumber}
      data-rendered={rendered || undefined}
      style={{ width, height }}
      role="img"
      aria-label={`Page ${pageNumber}`}
    >
      <canvas ref={canvasRef} style={{ width, height }} />
      {!rendered && <span className="pdf-page__number">{pageNumber}</span>}
    </div>
  );
}

function describeLoadError(error: unknown): string {
  if (error instanceof PasswordException) {
    return 'This PDF is password-protected, so it can’t be previewed here. Download it and open it in a PDF reader.';
  }
  return 'The preview couldn’t be loaded. You can still download the file, or open it in your browser’s own viewer.';
}

export default function PdfPreviewDialog({ material, onClose }: { material: Material; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [firstPage, setFirstPage] = useState<PageSize | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [zoomIndex, setZoomIndex] = useState(ZOOM_STEPS.indexOf(1));
  const [availableWidth, setAvailableWidth] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const titleId = useId();
  const zoom = ZOOM_STEPS[zoomIndex] ?? 1;

  // Open as a modal: focus is trapped inside and the page behind becomes inert.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    const task = getDocument({
      url: material.viewUrl,
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      wasmUrl: '/pdfjs/wasm/',
      // Fetch only the parts of large files that are being looked at.
      disableAutoFetch: true,
      rangeChunkSize: 256 * 1024,
    });
    task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
      if (total > 0) setProgress(Math.min(1, loaded / total));
    };
    let cancelled = false;
    task.promise
      .then(async (loaded) => {
        const page = await loaded.getPage(1);
        const viewport = page.getViewport({ scale: 1 });
        if (cancelled) return;
        setFirstPage({ width: viewport.width, height: viewport.height });
        setDoc(loaded);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason);
      });
    return () => {
      cancelled = true;
      void task.destroy();
    };
  }, [material.viewUrl]);

  useEffect(() => {
    if (!scroller) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setAvailableWidth(entry.contentRect.width);
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [scroller]);

  // Track which page is in view for the "Page 3 of 12" indicator.
  const onScroll = useCallback(() => {
    if (!scroller) return;
    const marker = scroller.getBoundingClientRect().top + scroller.clientHeight * 0.35;
    let page = 1;
    for (const el of scroller.querySelectorAll<HTMLElement>('[data-page]')) {
      if (el.getBoundingClientRect().top <= marker) page = Number(el.dataset.page);
      else break;
    }
    setCurrentPage(page);
  }, [scroller]);

  const fitScale = firstPage && availableWidth > 0 ? Math.min((availableWidth - 8) / firstPage.width, MAX_FIT_SCALE) : 1;
  const scale = Math.max(0.2, fitScale * zoom);
  const facts = [MATERIAL_KIND_LABELS[material.kind], formatBytes(material.sizeBytes), pagesLabel(doc?.numPages ?? material.pageCount)]
    .filter(Boolean)
    .join(' · ');

  return (
    <dialog
      ref={dialogRef}
      className="preview on-deep"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the backdrop (outside the panel) closes the preview.
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="preview__panel">
        <header className="preview__bar">
          <div className="preview__info">
            <p className="preview__course">
              {material.course.code} · {material.course.title}
            </p>
            <h2 id={titleId} className="preview__title">
              {material.title}
            </h2>
            <p className="preview__facts">{facts}</p>
          </div>
          <div className="preview__tools">
            {doc && (
              <span className="preview__page">
                Page {currentPage} of {doc.numPages}
              </span>
            )}
            <div className="preview__zoom" role="group" aria-label="Zoom">
              <button
                type="button"
                className="icon-button"
                aria-label="Zoom out"
                disabled={!doc || zoomIndex === 0}
                onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
              >
                <Icon name="zoomOut" />
              </button>
              <button
                type="button"
                className="preview__zoom-level"
                aria-label={`Zoom ${Math.round(zoom * 100)}%. Reset to fit width`}
                disabled={!doc}
                onClick={() => setZoomIndex(ZOOM_STEPS.indexOf(1))}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Zoom in"
                disabled={!doc || zoomIndex === ZOOM_STEPS.length - 1}
                onClick={() => setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
              >
                <Icon name="zoomIn" />
              </button>
            </div>
            <ButtonAnchor href={material.downloadUrl} download={material.fileName} size="sm" icon="download" className="preview__download">
              Download
            </ButtonAnchor>
            <a
              className="icon-button preview__external"
              href={material.viewUrl}
              target="_blank"
              rel="noopener"
              aria-label="Open in a new tab"
              title="Open in a new tab"
            >
              <Icon name="external" />
            </a>
            <button ref={closeRef} type="button" className="icon-button preview__close" aria-label="Close preview" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
        </header>

        <div className="preview__body" ref={setScroller} onScroll={onScroll}>
          {error ? (
            <div className="preview__message" role="alert">
              <Icon name="alert" size="2rem" />
              <p>{describeLoadError(error)}</p>
              <div className="preview__message-actions">
                <ButtonAnchor href={material.downloadUrl} download={material.fileName} icon="download">
                  Download PDF
                </ButtonAnchor>
                <ButtonAnchor href={material.viewUrl} target="_blank" rel="noopener" variant="secondary" icon="external">
                  Open in browser
                </ButtonAnchor>
              </div>
              <Link
                className="text-link"
                to={`/contact?${new URLSearchParams({ kind: 'broken_link', course: material.course.code, material: material.id })}#report`}
              >
                Report this file <Icon name="arrowRight" />
              </Link>
            </div>
          ) : doc && firstPage ? (
            <div className="preview__pages">
              {Array.from({ length: doc.numPages }, (_, i) => (
                <PdfPage key={i + 1} doc={doc} pageNumber={i + 1} scale={scale} fallbackSize={firstPage} root={scroller} />
              ))}
            </div>
          ) : (
            <SeismicLoader
              className="preview__loader"
              label={progress !== null && progress < 1 ? `Loading preview ${Math.round(progress * 100)}%` : 'Loading preview'}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
