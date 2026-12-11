import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { LEVELS } from '../../../shared/types';
import { Arc, CountUp, SplitSection } from '../components/Blocks';
import { ArrowLink, ButtonLink } from '../components/Button';
import { Icon } from '../components/Icon';
import { LevelCards, MaterialList } from '../components/Lists';
import { Photo } from '../components/Photo';
import { ReferenceCards } from '../components/References';
import { SearchBar } from '../components/SearchBar';
import { SeismicBand, SeismicTrace } from '../components/Seismic';
import { SplitWords } from '../components/SplitWords';
import { EmptyState, ErrorState, SkeletonList } from '../components/States';
import { Ticker } from '../components/Ticker';
import { api, keys } from '../lib/api';
import { HERO_PHOTO } from '../lib/images';
import { FEATURED_REFERENCES, STUDY_REFERENCES } from '../lib/references';
import { useReveal } from '../lib/useReveal';
import { useSeo } from '../lib/useSeo';
import { useSite } from '../lib/useSite';

export function HomePage() {
  const site = useSite();
  const home = useQuery({ queryKey: keys.home, queryFn: api.home });
  useSeo('GeoConnect · Academic resources', `Course notes and lecture materials for ${site.departmentName} students.`);
  useReveal([home.data]);

  const levels = home.data?.levels ?? LEVELS.map((level) => ({ level, courseCount: 0, materialCount: 0 }));

  return (
    <>
      <section className="hero on-dark" aria-labelledby="hero-title">
        <div className="hero__media" aria-hidden="true" data-parallax="16" data-parallax-from="top">
          <Photo photo={HERO_PHOTO} sizes="100vw" eager decorative />
        </div>
        <div className="container hero__inner">
          <div className="hero__brand">
            <img src="/department-logo.svg" alt="" width={56} height={56} className="hero__logo" />
            <p className="hero__dept">
              <span>{site.departmentName}</span>
              {site.universityName && <span className="muted">{site.universityName}</span>}
            </p>
          </div>

          <h1 id="hero-title" className="display display-hero hero__title">
            <span className="hero__line">
              <span>Your academic </span>
            </span>
            <span className="hero__line">
              <span>resources, </span>
            </span>
            <span className="hero__line hl">
              <span>all in one place.</span>
            </span>
          </h1>

          <div className="hero__grid">
            <p className="lede hero__intro">
              GeoConnect is the department’s home for course materials. Find the lecture notes, slides and handouts for
              every course from 100 to 400 Level, preview them in your browser, and download them whenever you need them.
            </p>
            <div className="hero__search">
              <SearchBar variant="hero" />
              <div className="hero__quick" role="group" aria-label="Go straight to a level">
                <span className="hero__quick-label">Jump to</span>
                {LEVELS.map((level) => (
                  <Link key={level} to={`/levels/${level}`} className="level-chip">
                    {level} Level
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="hero__trace-wrap" data-drift aria-hidden="true">
          <SeismicTrace className="hero__trace" animate seed={11} />
        </div>
        <Arc tone="bone" />
      </section>

      <Ticker />

      <section className="section levels-section" aria-labelledby="levels-title">
        <div className="container">
          <div className="section-head">
            <h2 id="levels-title" className="display display-huge" data-reveal>
              <SplitWords>
                Four levels.
                <br />
                <span className="hl">One place.</span>
              </SplitWords>
            </h2>
            <p className="lede muted" data-reveal style={{ '--i': 1 } as React.CSSProperties}>
              Every course is filed under its level. Pick yours to see its courses and all the materials uploaded for them.
            </p>
          </div>
          <LevelCards levels={levels} />
        </div>
      </section>

      <section className="section section--tight recent-section" aria-labelledby="recent-title">
        <div className="container">
          <SplitSection
            id="recent-title"
            heading={
              <>
                Recently
                <br />
                uploaded
              </>
            }
            aside={
              <div className="split__aside-body">
                <p className="muted">The newest notes and handouts added by the department.</p>
                <ArrowLink to="/search">Search all materials</ArrowLink>
              </div>
            }
          >
            {home.isPending ? (
              <SkeletonList rows={5} />
            ) : home.isError ? (
              <ErrorState error={home.error} title="Couldn’t load recent uploads" onRetry={() => void home.refetch()} />
            ) : home.data.recent.length === 0 ? (
              <EmptyState title="No materials yet">
                <p>Course materials will appear here as soon as the department uploads them.</p>
              </EmptyState>
            ) : (
              <MaterialList materials={home.data.recent} showCourse />
            )}
          </SplitSection>
        </div>
      </section>

      <section className="section section--tight references-section" aria-labelledby="references-title">
        <div className="container">
          <div className="section-head">
            <h2 id="references-title" className="display display-huge" data-reveal>
              <SplitWords>
                Quick
                <br />
                <span className="hl">references.</span>
              </SplitWords>
            </h2>
            <div className="section-head__aside" data-reveal style={{ '--i': 1 } as React.CSSProperties}>
              <p className="lede muted">Diagrams you will use from 100 Level to your final year.</p>
              <ArrowLink to="/references">See all {STUDY_REFERENCES.length} references</ArrowLink>
            </div>
          </div>
          <ReferenceCards references={FEATURED_REFERENCES} />
        </div>
      </section>

      <section className="numbers on-dark" aria-labelledby="numbers-title">
        <Arc tone="green" />
        <div className="container numbers__inner">
          <h2 id="numbers-title" className="eyebrow">
            The hub in numbers
          </h2>
          <dl className="numbers__grid">
            <div data-reveal>
              <dt>Courses</dt>
              <dd className="display">
                <CountUp value={home.data?.totals.courses ?? 0} />
              </dd>
            </div>
            <div data-reveal style={{ '--i': 1 } as React.CSSProperties}>
              <dt>PDF materials</dt>
              <dd className="display">
                <CountUp value={home.data?.totals.materials ?? 0} />
              </dd>
            </div>
            <div data-reveal style={{ '--i': 2 } as React.CSSProperties}>
              <dt>Downloads</dt>
              <dd className="display">
                <CountUp value={home.data?.totals.downloads ?? 0} />
              </dd>
            </div>
          </dl>
        </div>
        <SeismicBand className="numbers__band" />
        <div className="container">
          <div className="numbers__cta" data-reveal>
            <p className="display display-heading">
              <SplitWords>
              Can’t find a material?
              <br />
              <span className="hl">Tell us.</span>
              </SplitWords>
            </p>
            <div className="numbers__cta-actions">
              <ButtonLink to="/contact?kind=missing_material#report" variant="primary" icon="flag">
                Report a missing material
              </ButtonLink>
              <Link to="/about" className="text-link on-dark-link">
                About the department <Icon name="arrowRight" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
