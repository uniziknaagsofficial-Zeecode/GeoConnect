import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { PreviewProvider } from './preview/PreviewContext';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

/** Scrolls to the top (or to #hash) and moves focus to the page after each navigation. */
function useRouteFocus() {
  const { pathname, hash } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (hash) {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname, hash]);

  return mainRef;
}

export function Layout() {
  const mainRef = useRouteFocus();
  return (
    <PreviewProvider>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" ref={mainRef} tabIndex={-1} className="site-main">
        <Outlet />
      </main>
      <SiteFooter />
    </PreviewProvider>
  );
}
