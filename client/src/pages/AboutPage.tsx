import { useQuery } from '@tanstack/react-query';
import { LEVELS } from '../../../shared/types';
import { PageHero, SplitSection } from '../components/Blocks';
import { ArrowLink, ButtonLink } from '../components/Button';
import { Photo } from '../components/Photo';
import { SeismicTrace } from '../components/Seismic';
import { SplitWords } from '../components/SplitWords';
import { ABOUT } from '../content';
import { api, keys } from '../lib/api';
import { LEVEL_PHOTOS } from '../lib/images';
import { useReveal } from '../lib/useReveal';
import { useSeo } from '../lib/useSeo';
import { useSite } from '../lib/useSite';

const STEPS = [
  { title: 'Pick your level', body: 'Start from 100, 200, 300 or 400 Level, or search for a course code directly.' },
  { title: 'Open your course', body: 'Each course lists every PDF uploaded for it, newest first.' },
  { title: 'Preview or download', body: 'Read any document in your browser, or download it to study offline.' },
];

export function AboutPage() {
  const site = useSite();
  const home = useQuery({ queryKey: keys.home, queryFn: api.home });
  useSeo('About', `About the ${site.departmentName} and its academic resource hub.`);
  useReveal([home.data]);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: 'About' }]}
        eyebrow={site.universityName || 'The department'}
        photo={LEVEL_PHOTOS[300]}
        title={
          <>
            About the
            <br />
            <span className="hl">department</span>
          </>
        }
      >
        <p className="lede">{ABOUT.intro}</p>
      </PageHero>

      <section className="section section--tight" aria-labelledby="objectives" data-pin>
        <div className="container">
          <SplitSection id="objectives" heading={<>Academic<br />objectives</>}>
            <ol role="list" className="numbered-list">
              {ABOUT.objectives.map((item, i) => (
                <li key={item.title} data-reveal style={{ '--i': i } as React.CSSProperties}>
                  <span className="numbered-list__n display">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3 className="numbered-list__title">{item.title}</h3>
                    <p className="muted">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </SplitSection>
        </div>
      </section>

      <section className="section platform-section on-deep" aria-labelledby="platform" data-pin>
        <div className="platform-section__media" aria-hidden="true" data-oval data-parallax="8">
          <Photo photo={LEVEL_PHOTOS[200]} sizes="100vw" decorative />
        </div>
        <SeismicTrace className="platform-section__trace" seed={23} />
        <div className="container platform-section__inner">
          <div>
            <p className="eyebrow">The platform</p>
            <h2 id="platform" className="display display-title" data-reveal>
              <SplitWords>
                Why <span className="hl">GeoConnect</span> exists
              </SplitWords>
            </h2>
          </div>
          <div className="prose" data-reveal style={{ '--i': 1 } as React.CSSProperties}>
            {ABOUT.platform.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {home.data && (
              <p className="muted">
                Right now the hub holds {home.data.totals.materials} PDF materials across {home.data.totals.courses} courses.
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="how">
        <div className="container">
          <h2 id="how" className="display display-title how-title" data-reveal>
            <SplitWords>How it works</SplitWords>
          </h2>
          <ol role="list" className="steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="step" data-reveal style={{ '--i': i } as React.CSSProperties}>
                <span className="step__n display">{i + 1}</span>
                <h3 className="step__title">{step.title}</h3>
                <p className="muted">{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="about-cta" data-reveal>
            <div className="chip-row">
              {LEVELS.map((level) => (
                <ButtonLink key={level} to={`/levels/${level}`} variant="secondary" size="sm">
                  {level} Level
                </ButtonLink>
              ))}
            </div>
            <ArrowLink to="/contact">Contact the department</ArrowLink>
          </div>
        </div>
      </section>
    </>
  );
}
