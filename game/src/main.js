// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between six screens: title, play, paused, star chart, game over and sector
// complete. Discoveries, hits and endings are announced for screen readers as they happen.
//
// ?seed=N fixes the sector. ?shot=start|play|chart|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, SECTOR, STEP } from './config.js';
import { createWorld, EVENT_DISCOVERY, EVENT_DOCK, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WIN, NO_CONTROL } from './world.js';
import { ACTION_CHART, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_CHART, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best survey then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, Math.max(scene.best, readBest()));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let scanPingAt = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startRun() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survey started. Nine worlds await.');
  }

  function finishRun(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.data > best) {
      best = world.state.data;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won ? `Sector complete. ${world.state.data} data banked.` : `Survey over. ${world.state.data} data banked.`);
  }

  function handleEvents(events) {
    if (events & EVENT_DISCOVERY) {
      audio.discovery();
      const lastLog = world.state.log[world.state.log.length - 1];
      if (lastLog) announce(lastLog.text);
    }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_WIN) finishRun(true);
    else if (events & EVENT_OVER) finishRun(false);
  }

  function handleActions() {
    const click = input.takeClick();
    const actions = input.takeActions();
    if (click !== null && screen === SCREEN_PLAY) {
      const point = renderer.screenToWorld(world.state, click.x, click.y);
      world.state.waypoint = {
        x: Math.max(20, Math.min(SECTOR.width - 20, point.x)),
        y: Math.max(20, Math.min(SECTOR.height - 20, point.y)),
      };
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startRun();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_CHART) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_CHART) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_CHART;
        announce('Star chart. The discovery log is on the right.');
      } else if (screen === SCREEN_CHART) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED || screen === SCREEN_CHART) screen = SCREEN_PLAY;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true);
      return;
    }
    if (screen === SCREEN_PLAY) {
      handleEvents(world.step(STEP, input.control(), false));
      const wp = world.state.waypoint;
      if (wp && Math.hypot(wp.x - world.state.ship.x, wp.y - world.state.ship.y) < 42) world.state.waypoint = null;
      return;
    }
    // Chart, game over and sector complete: the sector drifts on behind the panel.
    if (screen === SCREEN_CHART || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      world.step(STEP, NO_CONTROL, false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen !== SCREEN_PAUSED) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen === SCREEN_PAUSED) break;
      }
    } else {
      accumulator = 0;
    }
    if (screen === SCREEN_PLAY && world.state.scan && world.state.scan.planet.scanProgress > 0) {
      if (now - scanPingAt > 450) {
        scanPingAt = now;
        audio.scanPing();
      }
    }
    audio.setThrust(screen === SCREEN_PLAY && world.state.thrusting, world.state.boosting);
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running survey rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starward Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
