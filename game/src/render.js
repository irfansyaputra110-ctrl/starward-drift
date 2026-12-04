// Everything the player sees: the sector from the ship's camera (parallax starfield, nebula,
// the star, the station, worlds with lit faces, asteroids, probes, the ship itself), the HUD
// with its fuel and hull bars and the discovery log feed, and the title, star chart, pause,
// game over and sector complete screens. Canvas 2D only; every shape is drawn from the
// generated art in the world state, so a world looks the same on every visit.

import { FONT, PALETTE, PLANETS, RANKS, SECTOR, SHIP, STATION, VIEW } from './config.js';
import { WORLD_TYPES } from './names.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CHART = 'chart';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** Lighten (positive amount) or darken a #rrggbb colour. */
function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (c) => clamp(Math.round(c + (amount > 0 ? (255 - c) * amount : c * amount)), 0, 255);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function rankFor(data) {
  let title = RANKS[0].title;
  for (const rank of RANKS) if (data >= rank.min) title = rank.title;
  return title;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function view() {
    const w = canvas.width;
    const h = canvas.height;
    const scale = Math.min(w / VIEW.width, h / VIEW.height);
    return { w, h, scale, ox: (w - VIEW.width * scale) / 2, oy: (h - VIEW.height * scale) / 2 };
  }

  function camera(state) {
    return {
      x: clamp(state.ship.x - VIEW.width / 2, 0, Math.max(0, SECTOR.width - VIEW.width)),
      y: clamp(state.ship.y - VIEW.height / 2, 0, Math.max(0, SECTOR.height - VIEW.height)),
    };
  }

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  // ---------- world pieces ----------

  function drawBackdrop(state, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.spaceFar);
    g.addColorStop(1, PALETTE.space);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Nebula clouds live in world space: soft colour washes drifting behind everything.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const neb of state.nebulas) {
      const x = neb.x - cam.x;
      const y = neb.y - cam.y;
      if (x < -neb.r || y < -neb.r || x > VIEW.width + neb.r || y > VIEW.height + neb.r) continue;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
      rg.addColorStop(0, `hsla(${neb.hue}, 80%, 55%, ${neb.alpha})`);
      rg.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
    }
    ctx.restore();
    // Three star layers in a wrapping tile, each scrolling slower than the world.
    const factors = [0.22, 0.45, 0.7];
    for (const star of state.stars) {
      const f = factors[star.layer];
      let x = (star.x - cam.x * f) % 1600;
      let y = (star.y - cam.y * f) % 1200;
      if (x < 0) x += 1600;
      if (y < 0) y += 1200;
      const twinkle = 0.65 + 0.35 * Math.sin(state.time * 1.7 + star.tw);
      ctx.globalAlpha = (0.35 + star.layer * 0.3) * twinkle;
      ctx.fillStyle = star.layer === 2 ? '#ffffff' : '#c9d8ff';
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
      if (x > VIEW.width - 4 && x - 1600 > -4) { ctx.beginPath(); ctx.arc(x - 1600, y, star.r, 0, Math.PI * 2); ctx.fill(); }
      if (y > VIEW.height - 4 && y - 1200 > -4) { ctx.beginPath(); ctx.arc(x, y - 1200, star.r, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(state, cam) {
    const x = state.star.x - cam.x;
    const y = state.star.y - cam.y;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 340);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.5)');
    glow.addColorStop(0.35, 'rgba(255, 160, 80, 0.16)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 340, y - 340, 680, 680);
    const core = ctx.createRadialGradient(x - 18, y - 18, 6, x, y, 96);
    core.addColorStop(0, '#fff6dd');
    core.addColorStop(0.55, '#ffd98a');
    core.addColorStop(1, '#ff9d4d');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, 92, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStation(state, cam, showLabels = true) {
    const st = state.station;
    const x = st.x - cam.x;
    const y = st.y - cam.y;
    if (state.docked || Math.hypot(state.ship.x - st.x, state.ship.y - st.y) < 420) {
      ctx.save();
      ctx.strokeStyle = 'rgba(126, 255, 176, 0.4)';
      ctx.setLineDash([8, 9]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, STATION.dockRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(st.angle);
    ctx.strokeStyle = '#aebfe0';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5f7195';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius - 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i * Math.PI) / 2) * STATION.radius, Math.sin((i * Math.PI) / 2) * STATION.radius);
      ctx.stroke();
    }
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const blink = Math.sin(state.time * 3.2) > 0 ? '#7dffb0' : '#274';
    ctx.fillStyle = blink;
    ctx.beginPath();
    ctx.arc(x + Math.cos(st.angle) * STATION.radius, y + Math.sin(st.angle) * STATION.radius, 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (showLabels) label(x, y - STATION.radius - 16, 'KEPLER GATE STATION', PALETTE.muted, 11);
  }

  function label(x, y, text, color, size = 13, align = 'center', bold = true) {
    ctx.font = `${bold ? '700' : '400'} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = 'rgba(3, 6, 14, 0.65)';
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
  }

  function drawPlanet(state, cam, planet, showLabels = true) {
    const def = WORLD_TYPES[planet.type];
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    const r = planet.radius;
    if (x < -r * 2 || y < -r * 2 || x > VIEW.width + r * 2 || y > VIEW.height + r * 2) return;
    // Back half of the ring, behind the body.
    if (planet.ring) {
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 205, 175, 0.5)';
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.65, r * 0.46, -0.32, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.5);
    glow.addColorStop(0, def.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Lit face: the light falls from the sector star's direction.
    const lx = state.star.x - planet.x;
    const ly = state.star.y - planet.y;
    const ll = Math.hypot(lx, ly) || 1;
    const gx = x + (lx / ll) * r * 0.45;
    const gy = y + (ly / ll) * r * 0.45;
    const body = ctx.createRadialGradient(gx, gy, r * 0.15, x, y, r * 1.25);
    body.addColorStop(0, shade(def.base, 0.35));
    body.addColorStop(0.55, def.base);
    body.addColorStop(1, def.deep);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface features, clipped to the disc and turning slowly with the world.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(planet.angle);
    ctx.scale(1, 1);
    ctx.fillStyle = def.deep;
    for (const b of planet.art.blobs) {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(b.dx * r, b.dy * r, b.r * r, b.r * r * 0.72, b.dx * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const band of planet.art.bands) {
      ctx.fillStyle = band.shade > 0 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(-r, band.dy * r - (band.h * r) / 2, r * 2, band.h * r);
    }
    for (const crack of planet.art.cracks) {
      ctx.strokeStyle = def.lava ? 'rgba(255, 110, 40, 0.9)' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = def.lava ? 2.4 : 1.4;
      ctx.beginPath();
      crack.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.dx * r, pt.dy * r);
        else ctx.lineTo(pt.dx * r, pt.dy * r);
      });
      ctx.stroke();
    }
    for (const crater of planet.art.craters) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(crater.dx * r, crater.dy * r, crater.r * r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(crater.dx * r, crater.dy * r, crater.r * r, Math.PI * 1.05, Math.PI * 1.6);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    for (const f of planet.art.facets) {
      ctx.beginPath();
      ctx.moveTo(f.x1 * r, f.y1 * r);
      ctx.lineTo(f.x2 * r, f.y2 * r);
      ctx.stroke();
    }
    ctx.restore();
    // Terminator: the night side, away from the star.
    const night = ctx.createRadialGradient(x - (lx / ll) * r * 0.4, y - (ly / ll) * r * 0.4, r * 0.3, x, y, r * 1.35);
    night.addColorStop(0, 'rgba(2, 4, 12, 0.52)');
    night.addColorStop(0.55, 'rgba(2, 4, 12, 0.12)');
    night.addColorStop(1, 'rgba(2, 4, 12, 0)');
    ctx.fillStyle = night;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Front half of the ring.
    if (planet.ring) {
      ctx.save();
      ctx.strokeStyle = 'rgba(235, 220, 190, 0.75)';
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.65, r * 0.46, -0.32, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }
    if (planet.anomaly && !planet.surveyed) {
      const pulse = 1 + 0.1 * Math.sin(state.time * 2.6);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.22 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Scan ring and progress, when the ship is working this world.
    const shipDist = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y) - r;
    if (!planet.surveyed && shipDist < PLANETS.scanPad * 1.7) {
      ctx.save();
      ctx.strokeStyle = 'rgba(110, 231, 255, 0.35)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + PLANETS.scanPad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (planet.scanProgress > 0) {
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 13, -Math.PI / 2, -Math.PI / 2 + planet.scanProgress * Math.PI * 2);
        ctx.stroke();
      }
    }
    if (planet.surveyed) {
      ctx.fillStyle = PALETTE.good;
      ctx.beginPath();
      ctx.arc(x + r * 0.78, y - r * 0.78, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#06280f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + r * 0.78 - 4.4, y - r * 0.78);
      ctx.lineTo(x + r * 0.78 - 1.4, y - r * 0.78 + 3.4);
      ctx.lineTo(x + r * 0.78 + 4.6, y - r * 0.78 - 3.6);
      ctx.stroke();
    }
    if (showLabels) {
      label(x, y + r + 24, planet.name.toUpperCase(), planet.surveyed ? PALETTE.text : '#cfe0ff', 13.5);
      label(x, y + r + 42, planet.surveyed ? planet.label : 'UNSCANNED', planet.surveyed ? PALETTE.good : PALETTE.muted, 10.5);
    }
  }

  function drawAsteroid(state, cam, a) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -60 || y < -60 || x > VIEW.width + 60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.angle);
    ctx.beginPath();
    a.verts.forEach((v, i) => {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const px = Math.cos(ang) * a.radius * v;
      const py = Math.sin(ang) * a.radius * v;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = '#6d6259';
    ctx.fill();
    ctx.strokeStyle = '#453d36';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-a.radius * 0.25, a.radius * 0.2, a.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawProbe(state, cam, probe) {
    if (probe.taken) return;
    const x = probe.x - cam.x;
    const y = probe.y - cam.y;
    if (x < -40 || y < -40 || x > VIEW.width + 40 || y > VIEW.height + 40) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(state.time * 0.7 + probe.phase) * 0.5);
    ctx.fillStyle = '#b8c4d8';
    ctx.fillRect(-8, -3.4, 16, 6.8);
    ctx.fillStyle = '#3f6fb8';
    ctx.fillRect(-15, -2, 6, 4);
    ctx.fillRect(9, -2, 6, 4);
    ctx.restore();
    const blink = Math.sin(state.time * 4 + probe.phase) > 0.2;
    ctx.fillStyle = blink ? '#7dffb0' : 'rgba(125, 255, 176, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y - 8, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (Math.hypot(state.ship.x - probe.x, state.ship.y - probe.y) < 300) label(x, y + 26, 'DERELICT PROBE', PALETTE.muted, 10.5);
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    if (state.thrusting) {
      const flick = 0.75 + 0.45 * Math.sin(state.time * 61) * Math.sin(state.time * 37);
      const len = (state.boosting ? 30 : 19) * flick;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ship.angle);
      const flame = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - len, 0);
      flame.addColorStop(0, state.boosting ? 'rgba(160, 240, 255, 0.95)' : 'rgba(255, 200, 110, 0.95)');
      flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-SHIP.radius + 2, -4.6);
      ctx.lineTo(-SHIP.radius - len, 0);
      ctx.lineTo(-SHIP.radius + 2, 4.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.over && !state.won ? state.time * 0.35 : ship.angle);
    const dead = state.over && !state.won;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(4, 5);
    ctx.lineTo(-11, 12);
    ctx.lineTo(-7, 3.4);
    ctx.lineTo(-7, -3.4);
    ctx.lineTo(-11, -12);
    ctx.lineTo(4, -5);
    ctx.closePath();
    const hullGrad = ctx.createLinearGradient(0, -12, 0, 12);
    hullGrad.addColorStop(0, dead ? '#5a6270' : '#f4f8ff');
    hullGrad.addColorStop(0.5, dead ? '#454b56' : '#b9c9e4');
    hullGrad.addColorStop(1, dead ? '#33373f' : '#7e93b8');
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.strokeStyle = dead ? '#22252b' : '#41557a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (!dead) {
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.ellipse(5.5, 0, 4.6, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5f56';
      ctx.beginPath();
      ctx.arc(-9, -10.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dffb0';
      ctx.beginPath();
      ctx.arc(-9, 10.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (ship.invuln > 0 && !state.over) {
      ctx.strokeStyle = `rgba(110, 231, 255, ${0.25 + 0.3 * Math.abs(Math.sin(state.time * 10))})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, SHIP.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWorld(state, showLabels = true) {
    const cam = camera(state);
    const shakeX = state.shake > 0 ? Math.sin(state.time * 87) * state.shake * 0.5 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.time * 79) * state.shake * 0.5 : 0;
    const c = { x: cam.x + shakeX, y: cam.y + shakeY };
    drawBackdrop(state, c);
    drawStar(state, c);
    for (const planet of state.planets) drawPlanet(state, c, planet, showLabels);
    for (const a of state.asteroids) drawAsteroid(state, c, a);
    for (const probe of state.probes) drawProbe(state, c, probe);
    drawStation(state, c, showLabels);
    // Waypoint: a dashed course line and its marker.
    if (state.waypoint) {
      const sx = state.ship.x - c.x;
      const sy = state.ship.y - c.y;
      const wx = state.waypoint.x - c.x;
      const wy = state.waypoint.y - c.y;
      ctx.save();
      ctx.strokeStyle = 'rgba(110, 231, 255, 0.55)';
      ctx.setLineDash([5, 7]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.moveTo(wx - 8, wy - 8); ctx.lineTo(wx + 8, wy + 8);
      ctx.moveTo(wx + 8, wy - 8); ctx.lineTo(wx - 8, wy + 8);
      ctx.stroke();
      ctx.restore();
      const d = Math.round(Math.hypot(state.waypoint.x - state.ship.x, state.waypoint.y - state.ship.y));
      label(wx, wy - 16, `${d} km`, PALETTE.accent, 11);
    }
    // Particles.
    for (const p of state.particles) {
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - c.x, p.y - c.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawShip(state, c);
    // Vignette.
    const v = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // ---------- HUD ----------

  function panel(x, y, w, h, alpha = 0.82) {
    ctx.fillStyle = `rgba(10, 16, 32, ${alpha})`;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, labelText, value, max, color) {
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(labelText, x, y + 4);
    const bx = x + 44;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(bx, y - 5, w, 10, 5);
    ctx.fill();
    const frac = clamp(value / max, 0, 1);
    const low = frac < 0.25;
    ctx.fillStyle = low && Math.sin(performance.now() / 160) > 0 ? PALETTE.bad : color;
    if (frac > 0) {
      ctx.beginPath();
      ctx.roundRect(bx, y - 5, Math.max(8, w * frac), 10, 5);
      ctx.fill();
    }
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(Math.ceil(value)), bx + w + 9, y + 4);
  }

  function drawHud(state, best) {
    panel(14, 12, VIEW.width - 28, 52);
    ctx.font = `800 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('STARWARD DRIFT', 30, 46);
    bar(196, 42, 128, 'FUEL', state.fuel, SHIP.maxFuel, PALETTE.fuel);
    bar(416, 42, 128, 'HULL', state.hull, SHIP.maxHull, PALETTE.hull);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WORLDS', 648, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(`${state.surveyedCount} / ${state.planets.length}`, 712, 47);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('DATA', 836, 46);
    ctx.fillStyle = PALETTE.data;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(`◆ ${state.data.toLocaleString('en-US')}`, 884, 47);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('CLOCK', 1032, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(formatTime(state.time), 1096, 47);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ◆ ${best.toLocaleString('en-US')}`, 1170, 46);
    // Centre prompt: scanning, in range, docked, or in trouble.
    let prompt = null;
    if (state.scan && state.scan.planet.scanProgress > 0) prompt = `SCANNING ${state.scan.planet.name.toUpperCase()} — ${Math.floor(state.scan.planet.scanProgress * 100)}%`;
    else if (state.scan) prompt = `HOLD  E  TO SCAN ${state.scan.planet.name.toUpperCase()}`;
    else if (state.docked) prompt = 'DOCKED — REFUELLING · REPAIRING';
    else if (state.fuel <= 0) prompt = 'TANKS DRY — DRIFT TO THE STATION OR THE GAS GIANT';
    if (prompt) {
      ctx.font = `800 14px ${FONT}`;
      const w = ctx.measureText(prompt).width + 34;
      panel(VIEW.width / 2 - w / 2, 76, w, 30, 0.88);
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = 'center';
      ctx.fillText(prompt, VIEW.width / 2, 96);
      ctx.textAlign = 'left';
    }
    drawLog(state, 4);
    // Controls hint.
    ctx.font = `600 11.5px ${FONT}`;
    ctx.fillStyle = 'rgba(143, 163, 200, 0.85)';
    ctx.fillText('W thrust · A/D turn · SHIFT boost · S brake', VIEW.width - 316, VIEW.height - 34);
    ctx.fillText('E scan · M star chart · click sets a waypoint', VIEW.width - 316, VIEW.height - 16);
  }

  function logColor(kind) {
    if (kind === 'find') return '#a9f5c6';
    if (kind === 'special') return PALETTE.warn;
    if (kind === 'warn') return '#ff9d9d';
    return '#c9d8f2';
  }

  function drawLog(state, count) {
    const entries = state.log.slice(-count);
    if (entries.length === 0) return;
    const lineH = 19;
    const h = entries.length * lineH + 16;
    const w = 512;
    const y = VIEW.height - h - 12;
    panel(14, y, w, h, 0.72);
    ctx.font = `700 10.5px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SHIP\'S LOG', 28, y + 17);
    entries.forEach((entry, i) => {
      const alpha = 0.45 + 0.55 * ((i + 1) / entries.length);
      ctx.globalAlpha = alpha;
      ctx.font = `600 12.5px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(formatTime(entry.t), 28, y + 17 + (i + 1) * lineH - 4);
      ctx.fillStyle = logColor(entry.kind);
      const text = entry.text.length > 62 ? `${entry.text.slice(0, 61)}…` : entry.text;
      ctx.fillText(text, 76, y + 17 + (i + 1) * lineH - 4);
      ctx.globalAlpha = 1;
    });
  }

  // ---------- screens ----------

  function drawTitle(state, best) {
    const shadeGrad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    shadeGrad.addColorStop(0, 'rgba(3, 5, 12, 0.55)');
    shadeGrad.addColorStop(0.45, 'rgba(3, 5, 12, 0.12)');
    shadeGrad.addColorStop(1, 'rgba(3, 5, 12, 0.6)');
    ctx.fillStyle = shadeGrad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = `800 68px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('STARWARD DRIFT', VIEW.width / 2, 168);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('Chart nine worlds. Mind your fuel. Bring back what they are hiding.', VIEW.width / 2, 206);
    panel(VIEW.width / 2 - 305, 452, 610, 158, 0.86);
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const lines = [
      'W / ↑ thrust · A D / ← → turn · SHIFT boost · S brake',
      'Hold E inside a world\'s dashed ring to scan it',
      'Dock at Kepler Gate Station to refuel and repair',
      'Skim the gas giant\'s clouds when the tanks run dry',
      'M opens the star chart and the full discovery log',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 488 + i * 25));
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 3);
    ctx.globalAlpha = pulse;
    ctx.font = `800 21px ${FONT}`;
    ctx.fillStyle = PALETTE.good;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 662);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best survey so far: ◆ ${best.toLocaleString('en-US')} data`, VIEW.width / 2, 690);
    }
    ctx.textAlign = 'left';
  }

  function drawChart(state) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.88)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(36, 30, VIEW.width - 72, VIEW.height - 60, 0.95);
    ctx.font = `800 21px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('STAR CHART — THE VESSKAR REACH', 62, 72);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Surveyed ${state.surveyedCount} of ${state.planets.length} worlds · ◆ ${state.data.toLocaleString('en-US')} data banked · clock ${formatTime(state.time)}`, 62, 96);
    // Map.
    const mapX = 62;
    const mapY = 116;
    const mapW = 742;
    const mapH = 500;
    ctx.fillStyle = 'rgba(8, 12, 26, 0.9)';
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapW, mapH, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    const sx = (wx) => mapX + (wx / SECTOR.width) * mapW;
    const sy = (wy) => mapY + (wy / SECTOR.height) * mapH;
    for (const a of state.asteroids) {
      ctx.fillStyle = 'rgba(160, 148, 132, 0.5)';
      ctx.fillRect(sx(a.x) - 1.4, sy(a.y) - 1.4, 2.8, 2.8);
    }
    const starGlow = ctx.createRadialGradient(sx(state.star.x), sy(state.star.y), 0, sx(state.star.x), sy(state.star.y), 30);
    starGlow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    starGlow.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(sx(state.star.x), sy(state.star.y), 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfe0ff';
    ctx.fillRect(sx(state.station.x) - 4, sy(state.station.y) - 4, 8, 8);
    ctx.font = `600 10.5px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('KEPLER GATE', sx(state.station.x) + 9, sy(state.station.y) + 3);
    for (const probe of state.probes) {
      if (probe.taken) continue;
      ctx.fillStyle = PALETTE.good;
      ctx.beginPath();
      ctx.arc(sx(probe.x), sy(probe.y), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const planet of state.planets) {
      const px = sx(planet.x);
      const py = sy(planet.y);
      const pr = Math.max(5.5, planet.radius * (mapW / SECTOR.width));
      ctx.fillStyle = planet.surveyed ? WORLD_TYPES[planet.type].base : '#4a5468';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      if (planet.ring) {
        ctx.strokeStyle = 'rgba(235, 220, 190, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(px, py, pr * 1.6, pr * 0.45, -0.32, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = `700 11.5px ${FONT}`;
      ctx.fillStyle = planet.surveyed ? PALETTE.text : PALETTE.muted;
      ctx.fillText(planet.name, px + pr + 6, py + 1);
      ctx.font = `600 10px ${FONT}`;
      ctx.fillStyle = planet.surveyed ? PALETTE.good : '#5f6f8c';
      ctx.fillText(planet.surveyed ? planet.label : 'UNSCANNED', px + pr + 6, py + 14);
    }
    // The ship.
    const shipX = sx(state.ship.x);
    const shipY = sy(state.ship.y);
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(state.ship.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, 4.6);
    ctx.lineTo(-6, -4.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = `700 10.5px ${FONT}`;
    const wfWidth = ctx.measureText('WAYFARER').width;
    ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
    ctx.fillRect(shipX + 8, shipY - 16, wfWidth + 6, 14);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('WAYFARER', shipX + 11, shipY - 5);
    // Discovery log column.
    const logX = mapX + mapW + 28;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('DISCOVERY LOG', logX, 128);
    let ly = 156;
    const finds = state.log.filter((e) => e.kind === 'find' || e.kind === 'special');
    if (finds.length === 0) {
      ctx.font = `600 12.5px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Nothing yet. The worlds are waiting.', logX, ly);
    }
    for (const entry of finds) {
      ctx.font = `700 11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(formatTime(entry.t), logX, ly);
      ctx.font = `600 12.5px ${FONT}`;
      ctx.fillStyle = logColor(entry.kind);
      const wrapped = wrap(entry.text, 46);
      wrapped.forEach((line, i) => {
        ctx.fillText(line, logX + 40, ly + i * 16);
      });
      ly += wrapped.length * 16 + 9;
      if (ly > VIEW.height - 84) break;
    }
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('M / Tab / Esc — back to flight', 62, VIEW.height - 48);
  }

  function wrap(text, chars) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > chars && line) {
        lines.push(line);
        line = word;
      } else line = (line + ' ' + word).trim();
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawEnd(state, best, won) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 330, 120, 660, 430, 0.94);
    ctx.textAlign = 'center';
    ctx.font = `800 40px ${FONT}`;
    ctx.fillStyle = won ? PALETTE.good : PALETTE.bad;
    ctx.fillText(won ? 'SECTOR COMPLETE' : 'THE SURVEY ENDS', VIEW.width / 2, 190);
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = PALETTE.warn;
    ctx.fillText(`Rank: ${rankFor(state.data)}`, VIEW.width / 2, 228);
    ctx.font = `600 16.5px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const rows = [
      `Survey data banked: ◆ ${state.data.toLocaleString('en-US')}`,
      `Worlds surveyed: ${state.surveyedCount} of ${state.planets.length}`,
      `Mission clock: ${formatTime(state.time)}`,
      `Hull remaining: ${Math.max(0, Math.ceil(state.hull))}% · Best survey: ◆ ${Math.max(best, state.data).toLocaleString('en-US')}`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, 276 + i * 30));
    const finds = state.log.filter((e) => e.kind === 'find' || e.kind === 'special').slice(-3);
    ctx.font = `600 13px ${FONT}`;
    finds.forEach((entry, i) => {
      ctx.fillStyle = logColor(entry.kind);
      const text = entry.text.length > 74 ? `${entry.text.slice(0, 73)}…` : entry.text;
      ctx.fillText(text, VIEW.width / 2, 420 + i * 21);
    });
    ctx.font = `800 16px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('PRESS ENTER TO FLY A NEW SECTOR', VIEW.width / 2, 516);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    fitCanvas();
    const v = view();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, v.w, v.h);
    ctx.setTransform(v.scale, 0, 0, v.scale, v.ox, v.oy);
    if (screen === SCREEN_CHART) {
      drawChart(state);
      return;
    }
    drawWorld(state, screen !== SCREEN_TITLE);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_OVER) drawEnd(state, best, false);
    else if (screen === SCREEN_WIN) drawEnd(state, best, true);
    else {
      drawHud(state, best);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.textAlign = 'center';
        ctx.font = `800 34px ${FONT}`;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
        ctx.font = `600 15px ${FONT}`;
        ctx.fillStyle = PALETTE.muted;
        ctx.fillText('P or Esc to resume · M for the star chart', VIEW.width / 2, VIEW.height / 2 + 32);
        ctx.textAlign = 'left';
      }
    }
  }

  /** Convert a click in client pixels to world coordinates, for waypoint setting. */
  function screenToWorld(state, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const v = view();
    const lx = ((clientX - rect.left) * (v.w / rect.width) - v.ox) / v.scale;
    const ly = ((clientY - rect.top) * (v.h / rect.height) - v.oy) / v.scale;
    const cam = camera(state);
    return { x: cam.x + lx, y: cam.y + ly };
  }

  return { draw, screenToWorld };
}
