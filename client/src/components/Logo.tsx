import { Link } from 'react-router';
import { useSite } from '../lib/useSite';

/** Department logo (a replaceable placeholder in /public) with the site and department names. */
export function Logo({ className }: { className?: string }) {
  const site = useSite();
  return (
    <Link to="/" className={['logo', className].filter(Boolean).join(' ')} aria-label={`GeoConnect, ${site.departmentName}: home`}>
      <img className="logo__mark" src="/department-logo.svg" alt="" width={44} height={44} />
      <span className="logo__text">
        <span className="logo__name">GeoConnect</span>
        <span className="logo__dept">{site.departmentName}</span>
      </span>
    </Link>
  );
}
