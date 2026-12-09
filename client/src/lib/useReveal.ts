import { useEffect } from 'react';
import { useLocation } from 'react-router';

const PENDING = '[data-reveal]:not([data-revealed])';

/**
 * Fades elements marked `data-reveal` into place as they scroll into view.
 * Elements already on screen show immediately; people who prefer reduced
 * motion see everything without animation (handled in CSS). Elements added
 * later (data arriving, a hot reload) are picked up too, so none stay hidden.
 */
export function useReveal(deps: unknown[] = []) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      for (const el of document.querySelectorAll<HTMLElement>(PENDING)) el.dataset.revealed = '';
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.revealed = '';
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    const watch = (root: ParentNode) => {
      for (const el of root.querySelectorAll<HTMLElement>(PENDING)) observer.observe(el);
    };
    watch(document);

    const added = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement)) continue;
          if (node.matches(PENDING)) observer.observe(node);
          watch(node);
        }
      }
    });
    added.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      added.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, ...deps]);
}
