import { Link } from 'react-router';
import { Arc, PageHero } from '../components/Blocks';
import { ArrowLink } from '../components/Button';
import { FieldPhotos, ReferenceCards } from '../components/References';
import { SplitWords } from '../components/SplitWords';
import { FIELD_PHOTOS, REFERENCE_TOPICS, STUDY_REFERENCES } from '../lib/references';
import { useReveal } from '../lib/useReveal';
import { useSeo } from '../lib/useSeo';

const FAN = ['plate-boundaries', 'seismic-waves', 'earth-magnetic-field'].map(
  (id) => STUDY_REFERENCES.find((reference) => reference.id === id)!.image.src,
);
/** How far each fanned sheet follows the mouse: the front one most. */
const FAN_DEPTH = [0.55, 1, 0.75];

export function ReferencesPage() {
  useSeo(
    'Study references',
    'Diagrams and charts for geophysics students: seismic waves, refraction, gravity, magnetics, resistivity, plate tectonics, rocks and geologic time.',
  );
  useReveal([]);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Study references' }]}
        eyebrow="Diagrams and charts"
        title={
          <>
            Study
            <br />
            <span className="hl">references</span>
          </>
        }
        aside={
          <div className="reference-fan">
            {FAN.map((src, i) => (
              <span
                key={src}
                className="reference-fan__sheet"
                style={{ '--i': i, '--depth': FAN_DEPTH[i] } as React.CSSProperties}
                data-drift
              >
                <img src={src} alt="" width={1600} height={1200} decoding="async" />
              </span>
            ))}
          </div>
        }
      >
        <p className="lede">Diagrams of the core ideas, from 100 Level to your final year. Open any one full screen, or download it.</p>
        <nav className="level-switch" aria-label="Topics">
          {REFERENCE_TOPICS.map((topic) => (
            <Link key={topic.id} to={{ hash: topic.id }} className="level-switch__item topic-chip">
              {topic.title}
            </Link>
          ))}
          <Link to={{ hash: 'field' }} className="level-switch__item topic-chip">
            In the field
          </Link>
        </nav>
      </PageHero>

      {REFERENCE_TOPICS.map((topic, i) => (
        <section
          key={topic.id}
          className={['section section--tight references-topic', i === REFERENCE_TOPICS.length - 1 && 'references-topic--last']
            .filter(Boolean)
            .join(' ')}
          aria-labelledby={topic.id}
        >
          <div className="container">
            <div className="references-topic__head">
              <h2 id={topic.id} className="display display-title" data-reveal>
                <SplitWords>{topic.title}</SplitWords>
              </h2>
            </div>
            <ReferenceCards references={STUDY_REFERENCES.filter((reference) => reference.topic === topic.id)} />
          </div>
          {i === REFERENCE_TOPICS.length - 1 && <Arc tone="deep" />}
        </section>
      ))}

      <section className="section field-section on-deep" aria-labelledby="field">
        <div className="container">
          <div className="field-section__head">
            <h2 id="field" className="display display-title" data-reveal>
              <SplitWords>
                In the <span className="hl">field</span>
              </SplitWords>
            </h2>
            <p className="lede" data-reveal style={{ '--i': 1 } as React.CSSProperties}>
              The instruments behind the diagrams, at work.
            </p>
          </div>
          <FieldPhotos photos={FIELD_PHOTOS} />
        </div>
        <Arc tone="bone" />
      </section>

      <section className="section section--tight">
        <div className="container references-more">
          <p className="lede">Looking for lecture notes rather than diagrams?</p>
          <ArrowLink to="/search">Search all course materials</ArrowLink>
        </div>
      </section>
    </>
  );
}
