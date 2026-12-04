// ASTRAEUS DRIFT — world generation: the Veil Reach star chart.
// One deterministic seed builds the starfield, the seven survey worlds,
// the asteroid belt and the solar-flare zones. Planets are hand-placed so
// every run has the same map; only the stars and asteroids are rolled.
import { WORLD, ASTEROID, ATLAS_SIZE } from './config.js';

/** Small deterministic PRNG (mulberry32) so the chart is the same every run. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seven worlds of the Atlas. Each has a look, a resource and a hazard. */
export const PLANETS = [
  { id: 'cinder',   name: 'Cinder',   x: 620,  y: 480,  radius: 74, color: '#e85d3d', dark: '#7a2413', resource: 'Helion',   amount: 14, hazard: 'Magma storms — hull burns near the surface', ring: false, craters: 9,  moons: 0 },
  { id: 'verdant',  name: 'Verdant',  x: 1560, y: 420,  radius: 88, color: '#4ecb71', dark: '#14532a', resource: 'Xenodata', amount: 11, hazard: 'Spore clouds scramble the scanner',      ring: false, craters: 4,  moons: 1 },
  { id: 'ferrum',   name: 'Ferrum',   x: 2680, y: 560,  radius: 66, color: '#b08954', dark: '#5d3f1d', resource: 'Ferrite',  amount: 16, hazard: 'Iron dunes hide magnetic traps',         ring: false, craters: 12, moons: 0 },
  { id: 'glaciem',  name: 'Glaciem',  x: 900,  y: 1420, radius: 80, color: '#a8d8f0', dark: '#3d6a8c', resource: 'Xenodata', amount: 12, hazard: 'Blizzard white-outs freeze the thrusters',  ring: false, craters: 6,  moons: 2 },
  { id: 'aurelia',  name: 'Aurelia',  x: 2050, y: 1560, radius: 96, color: '#f2c14e', dark: '#8a6410', resource: 'Helion',   amount: 15, hazard: 'Gold dust storms sandblast the hull',     ring: true,  craters: 3,  moons: 1 },
  { id: 'nimbus',   name: 'Nimbus',   x: 3050, y: 1680, radius: 108, color: '#9a7ee8', dark: '#3f2a7a', resource: 'Ferrite',  amount: 13, hazard: 'Lightning bands in the upper clouds',    ring: true,  craters: 0,  moons: 3 },
  { id: 'umbra',    name: 'Umbra',    x: 1750, y: 2250, radius: 70, color: '#5a6b8c', dark: '#1c2438', resource: 'Xenodata', amount: 18, hazard: 'The dark side never sees the sun',        ring: false, craters: 10, moons: 1 },
];

/** Solar-flare zones: standing in one drains hull until you leave. */
export const FLARE_ZONES = [
  { x: 1180, y: 950,  radius: 240, label: 'SOLAR FLARE' },
  { x: 2450, y: 1150, radius: 200, label: 'SOLAR FLARE' },
  { x: 1300, y: 1900, radius: 180, label: 'SOLAR FLARE' },
];

/** Home base: the survey ship launches from Anchorage Station. */
export const HOME = { x: 300, y: 1300, name: 'Anchorage Station' };

/**
 * Build a fresh world state: stars, planets (with survey state), asteroids
 * in a diagonal belt, flare zones, and the ship's starting state.
 */
export function createWorld(seed = 20261204) {
  const rng = makeRng(seed);

  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: 0.5 + rng() * 1.6,
      twinkle: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }

  // Nebula dust: soft coloured clouds that give deep space its depth.
  const nebulae = [];
  const nebulaColors = ['rgba(90, 60, 160, 0.10)', 'rgba(30, 90, 140, 0.10)', 'rgba(160, 60, 90, 0.08)'];
  for (let i = 0; i < 14; i += 1) {
    nebulae.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: 220 + rng() * 320,
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  // Asteroid belt: a diagonal band of tumbling rock between the inner worlds.
  const asteroids = [];
  for (let i = 0; i < ASTEROID.count; i += 1) {
    const t = rng();
    asteroids.push({
      x: 700 + t * 2200 + (rng() - 0.5) * 260,
      y: 950 + t * 500 + (rng() - 0.5) * 260,
      r: ASTEROID.minRadius + rng() * (ASTEROID.maxRadius - ASTEROID.minRadius),
      angle: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 1.2,
      vx: (rng() - 0.5) * 14,
      vy: (rng() - 0.5) * 14,
    });
  }

  const planets = PLANETS.map((p) => ({
    ...p,
    scanned: false,
    surveyed: false,
    // Deterministic craters so each world keeps its face.
    craterSpots: Array.from({ length: p.craters }, (_, i) => {
      const a = (i / Math.max(1, p.craters)) * Math.PI * 2 + p.radius * 0.01;
      const d = p.radius * (0.25 + ((i * 37) % 60) / 100);
      return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 3 + ((i * 13) % 8) };
    }),
  }));

  return {
    seed,
    stars,
    nebulae,
    asteroids,
    planets,
    flareZones: FLARE_ZONES.map((f) => ({ ...f, pulse: 0 })),
    home: { ...HOME },
    surveyedCount: 0,
    atlasSize: ATLAS_SIZE,
  };
}

/** Distance from a point to the nearest planet, and that planet. */
export function nearestPlanet(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y) - p.radius;
    if (d < bestD) { bestD = d; best = p; }
  }
  return { planet: best, distance: bestD };
}

/** True when the point sits inside any flare zone. */
export function inFlareZone(world, x, y) {
  for (const f of world.flareZones) {
    if (Math.hypot(f.x - x, f.y - y) < f.radius) return f;
  }
  return null;
}
