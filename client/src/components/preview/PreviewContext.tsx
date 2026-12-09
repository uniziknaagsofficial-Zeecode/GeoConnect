import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import type { Material } from '../../../../shared/types';

// pdf.js is large, so the viewer loads only when someone opens a preview.
const PdfPreviewDialog = lazy(() => import('./PdfPreviewDialog'));

type OpenPreview = (material: Material) => void;

const PreviewContext = createContext<OpenPreview>(() => {
  throw new Error('usePreview must be used inside <PreviewProvider>.');
});

export function usePreview(): OpenPreview {
  return useContext(PreviewContext);
}

export function PreviewProvider({ children }: { children: ReactNode }) {
  const [material, setMaterial] = useState<Material | null>(null);
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);
  const { pathname } = useLocation();

  // Following a link out of the preview closes it.
  useEffect(() => setMaterial(null), [pathname]);

  const open = useCallback<OpenPreview>((next) => {
    setReturnFocus(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setMaterial(next);
  }, []);

  const close = useCallback(() => {
    setMaterial(null);
    // Give focus back to the button that opened the preview.
    requestAnimationFrame(() => returnFocus?.focus());
  }, [returnFocus]);

  return (
    <PreviewContext.Provider value={open}>
      {children}
      {material && (
        <Suspense fallback={<div className="preview-backdrop-fallback" aria-hidden="true" />}>
          <PdfPreviewDialog key={material.id} material={material} onClose={close} />
        </Suspense>
      )}
    </PreviewContext.Provider>
  );
}
