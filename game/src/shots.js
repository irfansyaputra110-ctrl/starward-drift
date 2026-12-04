// The screenshot scenes behind ?shot=start|play|chart|end. Each one plays the real rules
// forward from a fresh sector with an autopilot at the controls — the pilot surveys worlds,
// docks at the station when the tanks run low, and brakes into a world's scan ring and holds
// the scan, exactly as a player does — so every frame is a real moment of a real game, and the
// same seed always stages the same frame.

import { PLANETS, STEP } from './config.js';
import { NO_CONTROL, steerControl } from './world.js';
import { SCREEN_CHART, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Bias a course away from the star's corona and from any asteroid looming close. */
function avoid(state, tx, ty) {
  const ship = state.ship;
  let ax = tx;
  let ay = ty;
  const bodies = [{ x: state.star.x, y: state.star.y, r: 210 }];
  for (const a of state.asteroids) bodies.push({ x: a.x, y: a.y, r: a.radius + 40 });
  for (const body of bodies) {
    const dx = ship.x - body.x;
    const dy = ship.y - body.y;
    const d = Math.hypot(dx, dy) || 1;
    const safe = body.r + 150;
    if (d < safe) {
      ax += (dx / d) * (safe - d) * 1.6;
      ay += (dy / d) * (safe - d) * 1.6;
    }
  }
  return { x: ax, y: ay };
}

function nearestUnsurveyed(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

/** One step of the autopilot: survey the nearest world, dock to refuel under 30 fuel. */
function pilotControl(state) {
  const ship = state.ship;
  if (state.docked && (state.fuel < 95 || state.hull < 90)) return { ...NO_CONTROL };
  if (state.fuel < 30 || state.hull < 35) {
    const target = avoid(state, state.station.x, state.station.y);
    return steerControl(state, target.x, target.y, 320);
  }
  const planet = nearestUnsurveyed(state);
  if (planet === null) return { ...NO_CONTROL };
  const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y) || 1;
  const surface = dist - planet.radius;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (surface < PLANETS.scanPad) {
    // In the ring: shed speed first, then hold against the drift and scan.
    if (speed > 55) return { ...NO_CONTROL, brake: true };
    const control = steerControl(state, planet.x, planet.y, 40);
    control.scan = true;
    control.brake = speed > 34;
    if (speed > 34) control.thrust = false;
    return control;
  }
  // Approach the near point of the scan ring, slower as the world gets closer, so the ship
  // arrives at a drift instead of ramming the surface it came to survey.
  const ringDist = planet.radius + PLANETS.scanPad * 0.55;
  const ringX = planet.x + ((ship.x - planet.x) / dist) * ringDist;
  const ringY = planet.y + ((ship.y - planet.y) / dist) * ringDist;
  const target = avoid(state, ringX, ringY);
  const cruise = Math.max(60, Math.min(330, surface * 1.15));
  return steerControl(state, target.x, target.y, cruise);
}

function fly(world, maxSeconds, until) {
  const limit = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    if (until(world.state)) return true;
    world.step(STEP, pilotControl(world.state), false);
    if (world.state.over) return until(world.state);
  }
  return until(world.state);
}

/**
 * Set `world` to the named scene (start, play, chart or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    fly(world, 300, (s) => s.surveyedCount >= 3 && s.scan !== null && s.scan.planet.scanProgress > 0.3 && s.scan.planet.scanProgress < 0.85);
    return { screen: SCREEN_PLAY, best: world.state.data };
  }
  if (name === 'chart') {
    fly(world, 420, (s) => s.surveyedCount >= 5);
    return { screen: SCREEN_CHART, best: world.state.data };
  }
  if (name === 'end') {
    fly(world, 1500, (s) => s.over);
    return { screen: world.state.won ? SCREEN_WIN : SCREEN_OVER, best: world.state.data };
  }
  const startSteps = Math.floor(4 / STEP);
  for (let i = 0; i < startSteps; i += 1) world.step(STEP, null, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
