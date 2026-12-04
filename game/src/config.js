// Every tuning number, size and colour for Starward Drift in one place. The view is a fixed
// 1280x720 logical area; the renderer scales it to the window, and the sector is a larger world
// the camera travels over, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The sector's extent in world units; the star sits at its centre. */
export const SECTOR = { width: 4200, height: 2800 };

export const SHIP = {
  radius: 13,
  /** Turn speed, radians a second. */
  turnRate: 3.6,
  /** Main drive acceleration, units a second squared. */
  thrust: 165,
  /** Shift multiplies thrust by this, and the fuel burn by BOOST_BURN. */
  boostMult: 2.1,
  boostBurn: 2.6,
  /** Fuel a second of ordinary thrust. */
  burnRate: 2.4,
  /** Braking (S) sheds speed at this rate and sips fuel. */
  brakeRate: 190,
  brakeBurn: 0.7,
  /** A whisper of drag so a drift always settles eventually; space still feels like space. */
  drag: 0.012,
  maxFuel: 100,
  maxHull: 100,
  /** Seconds of collision grace after a hit. */
  invulnerable: 1.1,
};

export const PLANETS = {
  count: 9,
  minRadius: 44,
  maxRadius: 96,
  gasRadius: 118,
  /** How far past a world's limb the scan ring reaches. */
  scanPad: 105,
  /** Extra reach past the gas giant's limb where its atmosphere can be scooped. */
  scoopPad: 85,
};

/** The station: dock inside DOCK_RADIUS to refuel and repair. */
export const STATION = { radius: 44, dockRadius: 128, fuelRate: 14, repairRate: 6 };

/** The sector's star: scenery, light source, and a wall of heat at its corona. */
export const STAR = { radius: 92, corona: 150 };

export const ASTEROIDS = { clusters: 3, perCluster: 9, minRadius: 13, maxRadius: 36 };

export const PROBES = { count: 3, radius: 16, data: 25 };

/** Score title by survey data banked, best last: the win screen's rank for the run. */
export const RANKS = [
  { min: 0, title: 'Drifter' },
  { min: 500, title: 'Surveyor' },
  { min: 800, title: 'Pathfinder' },
  { min: 1100, title: 'Void Cartographer' },
  { min: 1400, title: 'Keeper of the Starward' },
];

export const PALETTE = {
  space: '#05070f',
  spaceFar: '#0a0e22',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: 'rgba(110, 180, 255, 0.35)',
  text: '#e8f1ff',
  muted: '#8fa3c8',
  accent: '#6ee7ff',
  good: '#7dffb0',
  warn: '#ffd166',
  bad: '#ff6b6b',
  fuel: '#ffb454',
  hull: '#7dffb0',
  data: '#6ee7ff',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

/** Where the best survey (most data banked on a completed or lost run) is kept between visits. */
export const BEST_KEY = 'starward-drift.best';
