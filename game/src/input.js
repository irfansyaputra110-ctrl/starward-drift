// Keyboard and pointer input. Held keys are read as a flight control block every step; one-shot
// presses (launch, chart, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Clicks are kept with their client
// coordinates: the loop turns them into waypoints, or into a launch on the menu screens.

export const ACTION_CONFIRM = 1;
export const ACTION_CHART = 2;
export const ACTION_PAUSE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const SCAN = new Set(['KeyE', 'Space']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter', 'Space']);
const CHART = new Set(['KeyM', 'Tab']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GAME_KEYS = new Set([...LEFT, ...RIGHT, ...THRUST, ...BRAKE, ...SCAN, ...CHART, 'Space']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
    held.add(event.code);
    if (!event.repeat) {
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      if (CHART.has(event.code)) actions |= ACTION_CHART;
      if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    click = { x: event.clientX, y: event.clientY };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The held-key flight control the world steps with. */
    control() {
      return {
        rotate: (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0),
        thrust: held.has('ArrowUp') || held.has('KeyW'),
        brake: held.has('ArrowDown') || held.has('KeyS'),
        boost: held.has('ShiftLeft') || held.has('ShiftRight'),
        scan: held.has('KeyE') || held.has('Space'),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click's client coordinates, once, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
