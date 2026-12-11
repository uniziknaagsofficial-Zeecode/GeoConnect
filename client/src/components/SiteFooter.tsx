import { Link } from 'react-router';
import { LEVELS } from '../../../shared/types';
import { useSite } from '../lib/useSite';
import { Arc } from './Blocks';
import { ButtonLink } from './Button';
import { SplitWords } from './SplitWords';

export function SiteFooter() {
  const site = useSite();
  const year = new Date().getFullYear();
  const hasContact = Boolean(site.officeAddress || site.contactEmail || site.contactPhone);

  return (
    <footer className="site-footer on-deep">
      <Arc tone="deep" />
      <div className="container">
        <div className="site-footer__top">
          <div className="site-footer__intro">
            <p className="display display-heading" data-reveal>
              <SplitWords>
                One department.
                <br />
                Four levels.
                <br />
                <span className="hl">All in one place.</span>
              </SplitWords>
            </p>
            <ButtonLink to="/search" variant="light" icon="search">
              Find a course
            </ButtonLink>
          </div>

          <nav className="site-footer__cols" aria-label="Footer">
            <div>
              <p className="site-footer__label">Levels</p>
              <ul role="list">
                {LEVELS.map((level) => (
                  <li key={level}>
                    <Link to={`/levels/${level}`}>{level} Level</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="site-footer__label">Explore</p>
              <ul role="list">
                <li>
                  <Link to="/search">Search</Link>
                </li>
                <li>
                  <Link to="/references">Study references</Link>
                </li>
                <li>
                  <Link to="/about">About</Link>
                </li>
                <li>
                  <Link to="/contact">Contact</Link>
                </li>
                <li>
                  <Link to="/contact?kind=broken_link#report">Report a problem</Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="site-footer__label">Department</p>
              <ul role="list" className="site-footer__contact">
                <li>{site.departmentName}</li>
                {site.universityName && <li>{site.universityName}</li>}
                {site.officeAddress && <li className="site-footer__small">{site.officeAddress}</li>}
                {site.contactEmail && (
                  <li>
                    <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
                  </li>
                )}
                {site.contactPhone && (
                  <li>
                    <a href={`tel:${site.contactPhone.replace(/[^\d+]/g, '')}`}>{site.contactPhone}</a>
                  </li>
                )}
                {!hasContact && (
                  <li>
                    <Link to="/contact">Contact details</Link>
                  </li>
                )}
              </ul>
            </div>
          </nav>
        </div>

        <svg className="site-footer__wordmark" viewBox="0 0 1000 178" aria-hidden="true" focusable="false">
          <text x="0" y="172" textLength="1000" lengthAdjust="spacingAndGlyphs">
            GEOCONNECT
          </text>
        </svg>

        <div className="site-footer__bottom">
          <p>
            © {year} {site.departmentName}
            {site.universityName ? `, ${site.universityName}` : ''}. Materials are provided for students’ personal study.
          </p>
          <Link to="/admin" className="site-footer__admin">
            Admin sign in
          </Link>
        </div>
      </div>
    </footer>
  );
}
