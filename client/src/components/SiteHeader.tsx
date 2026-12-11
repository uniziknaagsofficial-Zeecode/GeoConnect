import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { LEVELS } from '../../../shared/types';
import { ButtonLink } from './Button';
import { Icon } from './Icon';
import { Logo } from './Logo';

const LEVEL_TAGLINES: Record<(typeof LEVELS)[number], string> = {
  100: 'Foundation year',
  200: 'Building the core',
  300: 'Applied geophysics',
  400: 'Final year',
};
export { LEVEL_TAGLINES };

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [tucked, setTucked] = useState(false);
  const { pathname } = useLocation();
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Tucks away while you read down the page, and comes back as soon as you scroll up.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 8);
      if (Math.abs(y - last) < 6) return;
      setTucked(y > last && y > 360);
      last = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
    <header
      className="site-header"
      data-scrolled={scrolled || undefined}
      data-tucked={(tucked && !open) || undefined}
      data-menu-open={open || undefined}
      onFocus={() => setTucked(false)}
    >
      <div className="container site-header__inner">
        <Logo />

        <nav className="site-nav" aria-label="Main">
          <div className="site-nav__levels" role="group" aria-label="Academic levels">
            <span className="site-nav__label" aria-hidden="true">
              Levels
            </span>
            {LEVELS.map((level) => (
              <NavLink key={level} to={`/levels/${level}`} className="site-nav__level" aria-label={`${level} Level`}>
                {level}
              </NavLink>
            ))}
          </div>
          <NavLink to="/references" className="site-nav__link">
            References
          </NavLink>
          <NavLink to="/about" className="site-nav__link">
            About
          </NavLink>
          <NavLink to="/contact" className="site-nav__link">
            Contact
          </NavLink>
        </nav>

        <div className="site-header__actions">
          <ButtonLink to="/search" size="sm" icon="search" className="site-header__search">
            Search
          </ButtonLink>
          <Link to="/search" className="icon-button site-header__search-icon" aria-label="Search">
            <Icon name="search" />
          </Link>
          <button
            ref={toggleRef}
            type="button"
            className="icon-button site-header__toggle"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
    </header>

      {/* Outside <header>: its backdrop-filter would otherwise size this fixed overlay to the header. */}
      <div id={menuId} className="mobile-menu on-dark" hidden={!open}>
        <nav className="container mobile-menu__inner" aria-label="Mobile">
          <p className="eyebrow">Academic levels</p>
          <ul role="list" className="mobile-menu__levels">
            {LEVELS.map((level, i) => (
              <li key={level} style={{ '--i': i } as React.CSSProperties}>
                <Link to={`/levels/${level}`} className="mobile-menu__level">
                  <span className="display">{level}</span>
                  <span className="display mobile-menu__level-word">Level</span>
                  <Icon name="arrowUpRight" className="mobile-menu__arrow" />
                </Link>
              </li>
            ))}
          </ul>
          <ul role="list" className="mobile-menu__links">
            <li>
              <Link to="/search">Search materials</Link>
            </li>
            <li>
              <Link to="/references">Study references</Link>
            </li>
            <li>
              <Link to="/about">About the department</Link>
            </li>
            <li>
              <Link to="/contact">Contact &amp; report a problem</Link>
            </li>
          </ul>
        </nav>
      </div>
    </>
  );
}
