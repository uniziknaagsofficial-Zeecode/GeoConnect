import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { scrollToElement, scrollToTop, startMotion } from '../lib/motion';
import { Intro } from './Intro';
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
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) scrollToElement(target);
      return;
    }
    scrollToTop();
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname, hash]);

  return mainRef;
}

export function Layout() {
  const mainRef = useRouteFocus();
  useEffect(() => startMotion(), []);
  return (
    <PreviewProvider>
      <Intro />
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
