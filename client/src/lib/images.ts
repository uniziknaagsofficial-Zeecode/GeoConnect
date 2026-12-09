// Site photography. The originals live in /IMAGES; these are
// web-sized WebP copies (see the README's "Images" section). Vite fingerprints
// each file, so browsers can cache them for a year.
import type { Level } from '../../../shared/types';
import quartz640 from '../assets/images/level-100-quartz-640.webp';
import quartz1200 from '../assets/images/level-100-quartz-1200.webp';
import rock640 from '../assets/images/level-200-folded-rock-640.webp';
import rock1200 from '../assets/images/level-200-folded-rock-1200.webp';
import fieldKit640 from '../assets/images/level-300-field-kit-640.webp';
import fieldKit1200 from '../assets/images/level-300-field-kit-1200.webp';
import offshore640 from '../assets/images/level-400-offshore-640.webp';
import offshore1200 from '../assets/images/level-400-offshore-1200.webp';
import rig800 from '../assets/images/rig-dusk-800.webp';
import rig1400 from '../assets/images/rig-dusk-1400.webp';
import rig2200 from '../assets/images/rig-dusk-2200.webp';

export interface Photo {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
  alt: string;
  /** CSS object-position, so crops keep the subject in frame. */
  position?: string;
}

export const set = (...sources: [string, number][]) => sources.map(([url, width]) => `${url} ${width}w`).join(', ');

export const HERO_PHOTO: Photo = {
  src: rig1400,
  srcSet: set([rig800, 800], [rig1400, 1400], [rig2200, 2200]),
  width: 2200,
  height: 1467,
  alt: 'A drilling rig silhouetted against streaks of orange cloud at dusk',
  position: '64% 58%',
};

export const LEVEL_PHOTOS: Record<Level, Photo> = {
  100: {
    src: quartz1200,
    srcSet: set([quartz640, 640], [quartz1200, 1200]),
    width: 1200,
    height: 674,
    alt: 'A cluster of clear quartz crystals resting on a mossy tree root',
    position: '54% 50%',
  },
  200: {
    src: rock1200,
    srcSet: set([rock640, 640], [rock1200, 1200]),
    width: 1200,
    height: 801,
    alt: 'Close-up of tightly folded rock layers in grey, black and ochre bands',
    position: '50% 50%',
  },
  300: {
    src: fieldKit1200,
    srcSet: set([fieldKit640, 640], [fieldKit1200, 1200]),
    width: 1200,
    height: 800,
    alt: 'A canvas field bag holding a rock hammer, notebooks, a compass and a sighting level',
    position: '50% 55%',
  },
  400: {
    src: offshore1200,
    srcSet: set([offshore640, 640], [offshore1200, 1200]),
    width: 1200,
    height: 720,
    alt: 'An offshore platform on red legs standing in a grey sea',
    position: '44% 50%',
  },
};
