// The sector's words: how worlds are named, what each kind of world looks like, and what a scan
// of it can find. Everything here is data and small text builders; the simulation lives in
// world.js and the drawing in render.js. All names and discoveries are original to this game.

import { pick } from './random.js';

const NAME_HEAD = ['Vess', 'Ond', 'Thal', 'Korr', 'Ael', 'Mir', 'Zan', 'Hel', 'Orun', 'Pell', 'Siv', 'Tarn', 'Ul', 'Rho', 'Kes', 'Vor'];
const NAME_TAIL = ['kar', 'eon', 'ira', 'und', 'ash', 'ome', 'aris', 'eth', 'ova', 'il', 'amar', 'une', 'is', 'ora', 'ek', 'ath'];
const NAME_SUFFIX = ['', '', '', ' Prime', ' Minor', ' II', ' III', ' IV', ' VI', ' Reach', ' Verge', ' Deep'];

/** A world's name from the seeded stream, e.g. "Vesskar", "Ondru Prime", "Thaleon Verge". */
export function worldName(random) {
  return pick(random, NAME_HEAD) + pick(random, NAME_TAIL) + pick(random, NAME_SUFFIX);
}

/**
 * The kinds of world a sector can hold. `base` and `glow` drive the renderer's gradients,
 * `bands`/`blobs`/`cracks`/`craters` say which surface features it draws, and `finds` is the
 * pool a completed scan draws its discovery from (text plus the survey data it banks).
 */
export const WORLD_TYPES = {
  verdant: {
    label: 'Verdant world',
    base: '#2e8f5b',
    deep: '#14532d',
    glow: 'rgba(110, 255, 170, 0.5)',
    blobs: true,
    finds: [
      { text: 'Breathing forests of glass-leaf trees', data: 80 },
      { text: 'A tide-locked lagoon full of singing eels', data: 70 },
      { text: 'Meadows that fold shut at dusk', data: 65 },
      { text: 'Spore clouds that spell weather a day ahead', data: 75 },
    ],
  },
  desert: {
    label: 'Desert world',
    base: '#d9a05b',
    deep: '#8a5a24',
    glow: 'rgba(255, 205, 110, 0.5)',
    bands: true,
    finds: [
      { text: 'Dunes that hum a single note all night', data: 60 },
      { text: 'A dry sea bed paved with salt mirrors', data: 70 },
      { text: 'Wind-carved arches older than the star', data: 65 },
      { text: 'Buried river channels, still damp at depth', data: 85 },
    ],
  },
  ice: {
    label: 'Ice world',
    base: '#cfe8ff',
    deep: '#5b84b8',
    glow: 'rgba(190, 230, 255, 0.55)',
    cracks: true,
    finds: [
      { text: 'Geysers of nitrogen through blue ice', data: 75 },
      { text: 'A frozen ocean with a warm, dark heart', data: 95 },
      { text: 'Ice caves lit by trapped starlight', data: 70 },
      { text: 'Slow glaciers calving into a mist sea', data: 60 },
    ],
  },
  lava: {
    label: 'Lava world',
    base: '#4a2320',
    deep: '#1c0b09',
    glow: 'rgba(255, 120, 60, 0.6)',
    cracks: true,
    lava: true,
    finds: [
      { text: 'Rivers of basalt flowing between black shores', data: 80 },
      { text: 'Obsidian plains sharp as broken glass', data: 65 },
      { text: 'A caldera the size of a small sea', data: 85 },
      { text: 'Sulphur springs in impossible colours', data: 70 },
    ],
  },
  ocean: {
    label: 'Ocean world',
    base: '#2b6fd6',
    deep: '#123a75',
    glow: 'rgba(110, 190, 255, 0.5)',
    blobs: true,
    finds: [
      { text: 'No land at all: one world-girdling sea', data: 85 },
      { text: 'Islands of living coral that drift with the currents', data: 90 },
      { text: 'Storms that have circled for a century', data: 70 },
      { text: 'Bioluminescent trenches, cities of light', data: 100 },
    ],
  },
  crystal: {
    label: 'Crystal world',
    base: '#8b6fd8',
    deep: '#463078',
    glow: 'rgba(200, 160, 255, 0.55)',
    facets: true,
    finds: [
      { text: 'Crystal spires that ring when the wind turns', data: 90 },
      { text: 'Fields of quartz tuned to the star\'s pulse', data: 85 },
      { text: 'A cavern of amethyst big enough to dock in', data: 95 },
      { text: 'Prisms that split dawn into nine colours', data: 75 },
    ],
  },
  barren: {
    label: 'Barren world',
    base: '#9a958c',
    deep: '#55504a',
    glow: 'rgba(200, 195, 185, 0.4)',
    craters: true,
    finds: [
      { text: 'Craters inside craters, down to the bedrock', data: 50 },
      { text: 'Regolith rich in rare isotopes', data: 85 },
      { text: 'A single mountain taller than the sky is deep', data: 60 },
      { text: 'Ancient lava tubes, hollow and echoing', data: 70 },
    ],
  },
  gas: {
    label: 'Gas giant',
    base: '#d8b48a',
    deep: '#8a6a9e',
    glow: 'rgba(255, 220, 170, 0.5)',
    bands: true,
    finds: [
      { text: 'A storm eye wide enough to swallow a moon', data: 90 },
      { text: 'Ammonia clouds in bands of rust and cream', data: 70 },
      { text: 'Lightning that arcs between the cloud decks', data: 80 },
      { text: 'A shepherd moonlet hiding in the rings\' shadow', data: 85 },
    ],
  },
};

/** The deck of kinds a sector is dealt from: one gas giant, the rest a spread of rocky worlds. */
export const TYPE_DECK = ['verdant', 'desert', 'ice', 'lava', 'ocean', 'crystal', 'barren', 'verdant', 'ice'];

/** Rare finds that replace a world's ordinary discovery when its `special` slot comes up. */
export const SPECIAL_FINDS = {
  ruins: { text: 'RUINS: a dead city\'s grid, older than any chart', data: 150 },
  artifact: { text: 'ARTIFACT: a singing obelisk that answers the scanner', data: 250 },
  cache: { text: 'CACHE: a prospector\'s buried fuel and data cores', data: 90 },
  beacon: { text: 'BEACON: a derelict relay still whispering its call sign', data: 110 },
};
