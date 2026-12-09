// Study references: diagrams and charts students can open full screen or download.
// The seven GeoConnect diagrams are drawn by tools/diagrams (see its README); the
// others came from the department's IMAGES folder.
import magneticPng from '../assets/diagrams/earth-magnetic-field.png';
import magneticSvg from '../assets/diagrams/earth-magnetic-field.svg';
import magneticThumb from '../assets/diagrams/earth-magnetic-field-800.webp';
import methodsPng from '../assets/diagrams/geophysical-methods.png';
import methodsSvg from '../assets/diagrams/geophysical-methods.svg';
import methodsThumb from '../assets/diagrams/geophysical-methods-800.webp';
import gravityPng from '../assets/diagrams/gravity-anomaly.png';
import gravitySvg from '../assets/diagrams/gravity-anomaly.svg';
import gravityThumb from '../assets/diagrams/gravity-anomaly-800.webp';
import platesPng from '../assets/diagrams/plate-boundaries.png';
import platesSvg from '../assets/diagrams/plate-boundaries.svg';
import platesThumb from '../assets/diagrams/plate-boundaries-800.webp';
import resistivityPng from '../assets/diagrams/resistivity-arrays.png';
import resistivitySvg from '../assets/diagrams/resistivity-arrays.svg';
import resistivityThumb from '../assets/diagrams/resistivity-arrays-800.webp';
import refractionPng from '../assets/diagrams/seismic-refraction-reflection.png';
import refractionSvg from '../assets/diagrams/seismic-refraction-reflection.svg';
import refractionThumb from '../assets/diagrams/seismic-refraction-reflection-800.webp';
import wavesPng from '../assets/diagrams/seismic-waves.png';
import wavesSvg from '../assets/diagrams/seismic-waves.svg';
import wavesThumb from '../assets/diagrams/seismic-waves-800.webp';
import fieldGeophone640 from '../assets/images/field-geophone-640.webp';
import fieldGeophone1200 from '../assets/images/field-geophone-1200.webp';
import fieldGpr640 from '../assets/images/field-gpr-640.webp';
import fieldGpr1200 from '../assets/images/field-gpr-1200.webp';
import fieldGravimeter640 from '../assets/images/field-gravimeter-640.webp';
import fieldGravimeter1200 from '../assets/images/field-gravimeter-1200.webp';
import fieldMagnetometer640 from '../assets/images/field-magnetometer-640.webp';
import fieldMagnetometer1200 from '../assets/images/field-magnetometer-1200.webp';
import fieldResistivity640 from '../assets/images/field-resistivity-640.webp';
import fieldResistivity1200 from '../assets/images/field-resistivity-1200.webp';
import fieldSeismometer640 from '../assets/images/field-seismometer-640.webp';
import fieldSeismometer1200 from '../assets/images/field-seismometer-1200.webp';
import timeScale800 from '../assets/images/geologic-time-scale-800.webp';
import timeScale2000 from '../assets/images/geologic-time-scale-2000.webp';
import timeScaleJpg from '../assets/images/geologic-time-scale.jpg';
import layers800 from '../assets/images/layers-of-the-earth-800.webp';
import layers2000 from '../assets/images/layers-of-the-earth-2000.webp';
import layersJpg from '../assets/images/layers-of-the-earth.jpg';
import lithosphere800 from '../assets/images/lithosphere-800.webp';
import lithosphere2000 from '../assets/images/lithosphere-2000.webp';
import lithosphereJpg from '../assets/images/lithosphere.jpg';
import rocks800 from '../assets/images/rock-classification-800.webp';
import rocksJpg from '../assets/images/rock-classification.jpg';
import rocksThumb from '../assets/images/rock-classification-thumb.webp';
import { set, type Photo } from './images';

export type ReferenceTopic = 'overview' | 'earth' | 'seismic' | 'potential' | 'electrical';

export const REFERENCE_TOPICS: { id: ReferenceTopic; title: string }[] = [
  { id: 'overview', title: 'Start here' },
  { id: 'earth', title: 'Earth and rocks' },
  { id: 'seismic', title: 'Seismic methods' },
  { id: 'potential', title: 'Gravity and magnetics' },
  { id: 'electrical', title: 'Electrical methods' },
];

export interface StudyReference {
  id: string;
  topic: ReferenceTopic;
  title: string;
  description: string;
  /** Thumbnail on the card. */
  image: Photo;
  /** 'cover' crops tall charts to their top part on the card. */
  thumbFit?: 'contain' | 'cover';
  /** Shown in the full-screen viewer. */
  large: string;
  /** Width in pixels when the viewer is zoomed to full size. */
  zoomWidth: number;
  /** File for downloading and printing. */
  download: string;
  downloadName: string;
  credit?: string;
}

/** One of the GeoConnect diagrams: SVG in the viewer, PNG to download. */
function diagram(
  id: string,
  topic: ReferenceTopic,
  title: string,
  description: string,
  alt: string,
  files: { thumb: string; svg: string; png: string },
): StudyReference {
  return {
    id,
    topic,
    title,
    description,
    image: { src: files.thumb, width: 1600, height: 1200, alt },
    large: files.svg,
    zoomWidth: 2400,
    download: files.png,
    downloadName: `${id}.png`,
  };
}

export const STUDY_REFERENCES: StudyReference[] = [
  diagram(
    'geophysical-methods',
    'overview',
    'Geophysical methods at a glance',
    'Nine methods side by side: what each one measures, its units and what it is used for.',
    'Table of nine geophysical methods with the physical property each one measures, its units and typical uses',
    { thumb: methodsThumb, svg: methodsSvg, png: methodsPng },
  ),
  {
    id: 'layers-of-the-earth',
    topic: 'earth',
    title: 'Layers of the Earth',
    description: 'The crust, mantle, outer core and inner core in one simple cross-section.',
    image: {
      src: layers800,
      srcSet: set([layers800, 800], [layers2000, 2000]),
      width: 2000,
      height: 1848,
      alt: 'Wedge-shaped cross-section of the Earth labelled crust, mantle, outer core and inner core',
    },
    large: layers2000,
    zoomWidth: 2000,
    download: layersJpg,
    downloadName: 'layers-of-the-earth.jpg',
    credit: 'Illustration: Freepik',
  },
  {
    id: 'lithosphere',
    topic: 'earth',
    title: 'The lithosphere',
    description: 'How the crust and uppermost mantle make up the lithosphere, with depths to each boundary down to 6,378 km.',
    image: {
      src: lithosphere800,
      srcSet: set([lithosphere800, 800], [lithosphere2000, 2000]),
      width: 2000,
      height: 1807,
      alt: 'Cross-section of the Earth showing the lithosphere, asthenosphere, mantle, outer core and inner core with depths',
    },
    large: lithosphere2000,
    zoomWidth: 2000,
    download: lithosphereJpg,
    downloadName: 'lithosphere-diagram.jpg',
    credit: 'Illustration: Freepik',
  },
  diagram(
    'plate-boundaries',
    'earth',
    'Plate boundaries',
    'Divergent, convergent and transform boundaries, and the earthquakes and volcanoes each one produces.',
    'Cross-sections of a mid-ocean ridge and a subduction zone, and a plan view of a transform fault offsetting a stream',
    { thumb: platesThumb, svg: platesSvg, png: platesPng },
  ),
  {
    id: 'rock-classification',
    topic: 'earth',
    title: 'Rock classification',
    description:
      'Igneous, metamorphic and sedimentary rocks, with photos of common examples. Note: tuff, shown here as sedimentary, is compacted volcanic ash and is usually classed as igneous.',
    image: {
      src: rocksThumb,
      width: 800,
      height: 600,
      alt: 'Photos of common igneous, metamorphic and sedimentary rocks, grouped by rock type',
    },
    thumbFit: 'cover',
    large: rocks800,
    zoomWidth: 800,
    download: rocksJpg,
    downloadName: 'rock-classification.jpg',
    credit: 'Infographic: Outforia',
  },
  {
    id: 'geologic-time-scale',
    topic: 'earth',
    title: 'Geologic time scale',
    description: 'Eons, eras, periods, epochs and stages, with their ages in millions of years, from the Hadean to today.',
    image: {
      src: timeScale800,
      srcSet: set([timeScale800, 800], [timeScale2000, 2000]),
      width: 2000,
      height: 1500,
      alt: 'Chart of the geologic time scale, divided into eons, eras, periods, epochs and stages with their ages',
    },
    large: timeScale2000,
    zoomWidth: 2000,
    download: timeScaleJpg,
    downloadName: 'geologic-time-scale.jpg',
    credit: 'Based on the ICS International Chronostratigraphic Chart',
  },
  diagram(
    'seismic-waves',
    'seismic',
    'Seismic waves',
    'How P, S, Love and Rayleigh waves move the ground as they pass, with typical speeds.',
    'Four blocks of ground showing how P, S, Love and Rayleigh waves deform the ground as they pass',
    { thumb: wavesThumb, svg: wavesSvg, png: wavesPng },
  ),
  diagram(
    'seismic-refraction-reflection',
    'seismic',
    'Refraction and reflection',
    'Ray paths in a two-layer ground and the travel-time graph they give, with the key formulas.',
    'Travel-time graph of direct, reflected and head waves above a two-layer cross-section showing their ray paths',
    { thumb: refractionThumb, svg: refractionSvg, png: refractionPng },
  ),
  diagram(
    'gravity-anomaly',
    'potential',
    'Gravity anomaly and corrections',
    'The anomaly over a buried sphere, the half-width depth rule, and the free-air and Bouguer corrections.',
    'Bell-shaped gravity anomaly above a buried dense sphere, with the formulas for the anomaly and gravity corrections',
    { thumb: gravityThumb, svg: gravitySvg, png: gravityPng },
  ),
  diagram(
    'earth-magnetic-field',
    'potential',
    'The Earth’s magnetic field',
    'The dipole field, and how F, H, Z, declination and inclination fit together.',
    'Dipole field lines around the Earth with a tilted bar magnet, and a 3D sketch of the field components F, H, Z, D and I',
    { thumb: magneticThumb, svg: magneticSvg, png: magneticPng },
  ),
  diagram(
    'resistivity-arrays',
    'electrical',
    'Resistivity arrays',
    'Wenner, Schlumberger and dipole–dipole layouts, with the geometric factor K for each.',
    'Wenner, Schlumberger and dipole–dipole electrode layouts with their current and voltage loops and geometric factors',
    { thumb: resistivityThumb, svg: resistivitySvg, png: resistivityPng },
  ),
];

/** Shown on the home page. */
export const FEATURED_REFERENCES = ['geophysical-methods', 'seismic-waves', 'layers-of-the-earth'].map(
  (id) => STUDY_REFERENCES.find((reference) => reference.id === id)!,
);

// ---------------------------------------------------------------- field photos
// Photos of the instruments at work, from Wikimedia Commons. Their licences need the
// author, the licence and a note of any changes (we cropped some), shown under each.
export interface FieldPhoto {
  id: string;
  method: string;
  instrument: string;
  description: string;
  photo: Photo;
  credit: { author: string; source: string; licence: string; licenceUrl?: string; cropped?: boolean };
}

const CC_BY_SA_3 = 'https://creativecommons.org/licenses/by-sa/3.0/';
const CC_BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/';

export const FIELD_PHOTOS: FieldPhoto[] = [
  {
    id: 'seismometer',
    method: 'Seismic',
    instrument: 'Seismometer',
    description:
      'Records the ground shaking as earthquake waves pass; their arrival times map the Earth’s interior.',
    photo: {
      src: fieldSeismometer1200,
      srcSet: set([fieldSeismometer640, 640], [fieldSeismometer1200, 1200]),
      width: 1200,
      height: 800,
      alt: 'A seismometer in a sealed yellow spherical housing, labelled “Seismograph” in Russian, held in a black metal frame',
    },
    credit: {
      author: '© Lesless / Wikimedia Commons',
      source:
        'https://commons.wikimedia.org/wiki/File:%22%D0%A1%D0%B5%D0%B9%D1%81%D0%BC%D0%BE%D0%B3%D1%80%D0%B0%D1%84%22_Seismometer_in_Moscow_Institute_of_Physics_and_Technology_20260330_133932.jpg',
      licence: 'CC BY-SA 4.0',
      licenceUrl: CC_BY_SA_4,
      cropped: true,
    },
  },
  {
    id: 'geophone',
    method: 'Seismic',
    instrument: 'Geophone node',
    description:
      'Turns ground vibration into an electrical signal. This one records on its own, with GPS for timing.',
    photo: {
      src: fieldGeophone1200,
      srcSet: set([fieldGeophone640, 640], [fieldGeophone1200, 1200]),
      width: 1200,
      height: 800,
      alt: 'An orange and white geophone unit buried in soil and grass, with a “Don’t touch” label',
      position: '40% 50%',
    },
    credit: {
      author: 'IIVQ',
      source: 'https://commons.wikimedia.org/wiki/File:Geofoon_SCAN_Aardwarmte_2.jpg',
      licence: 'CC BY-SA 4.0',
      licenceUrl: CC_BY_SA_4,
    },
  },
  {
    id: 'gravimeter',
    method: 'Gravity',
    instrument: 'Gravimeter',
    description:
      'Senses changes in gravity of about a billionth of the Earth’s pull, from dense rock or empty caves below.',
    photo: {
      src: fieldGravimeter1200,
      srcSet: set([fieldGravimeter640, 640], [fieldGravimeter1200, 1200]),
      width: 1200,
      height: 800,
      alt: 'A Scintrex CG-5 Autograv gravimeter with a blue keypad and levelling screen, standing on a concrete kerb',
    },
    credit: {
      author: 'David Monniaux',
      source: 'https://commons.wikimedia.org/wiki/File:Autograv_CG5_P1150849.JPG',
      licence: 'CC BY-SA 3.0',
      licenceUrl: CC_BY_SA_3,
      cropped: true,
    },
  },
  {
    id: 'magnetometer',
    method: 'Magnetic',
    instrument: 'Marine magnetometer',
    description:
      'Towed behind a ship, it maps the magnetic field to find wrecks, pipelines and buried geology.',
    photo: {
      src: fieldMagnetometer1200,
      srcSet: set([fieldMagnetometer640, 640], [fieldMagnetometer1200, 1200]),
      width: 1200,
      height: 795,
      alt: 'A yellow and white Geometrics G-882 magnetometer resting on a wooden crate on a ship’s deck, beside a reel of yellow cable',
    },
    credit: {
      author: 'U.S. Navy, John F. Williams',
      source:
        'https://commons.wikimedia.org/wiki/File:US_Navy_040822-N-7676W-012_The_Geometrics_G-882_Magnetometer_is_one_of_the_main_survey_tools_being_used_in_a_high-tech_underwater_search_for_the_Navy%27s_first_submarine_the_Alligator.jpg',
      licence: 'Public domain',
    },
  },
  {
    id: 'resistivity',
    method: 'Electrical',
    instrument: 'Resistivity survey',
    description:
      'Current goes in through some electrodes and voltage is read at others, imaging resistivity below the line.',
    photo: {
      src: fieldResistivity1200,
      srcSet: set([fieldResistivity640, 640], [fieldResistivity1200, 1200]),
      width: 1200,
      height: 800,
      alt: 'A resistivity survey cable with electrode clips laid across grass, with orange and yellow leads and cable reels beside a gravel road',
    },
    credit: {
      author: 'ChristchurchHistorian',
      source: 'https://commons.wikimedia.org/wiki/File:Electrical_Resistivity_2026_(1).jpg',
      licence: 'CC BY-SA 4.0',
      licenceUrl: CC_BY_SA_4,
      cropped: true,
    },
  },
  {
    id: 'gpr',
    method: 'Electromagnetic',
    instrument: 'Ground-penetrating radar',
    description: 'Sends radar pulses into the ground and times the echoes, finding pipes, cables and shallow layers.',
    photo: {
      src: fieldGpr1200,
      srcSet: set([fieldGpr640, 640], [fieldGpr1200, 1200]),
      width: 1200,
      height: 800,
      alt: 'A person in a high-visibility vest pushing an orange ground-penetrating radar cart with a screen across grass',
    },
    credit: {
      author: 'The Charles Machine Works',
      source: 'https://commons.wikimedia.org/wiki/File:Ground_Penetrating_Radar_in_use.jpg',
      licence: 'CC BY-SA 2.0',
      licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
      cropped: true,
    },
  },
];
