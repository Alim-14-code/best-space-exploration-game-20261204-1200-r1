// ASTRAEUS DRIFT — scan, survey and the discovery log.
// The scan pulse reveals a world's data; a survey lands the find, pays its
// resources and writes it into the log. Every discovery changes the next
// move: a surveyed world is done, and the Atlas counts down to completion.
import { SCAN, SURVEY, RESOURCES } from './config.js';

/** Fresh discovery state: resources, log lines and scan effects. */
export function createDiscovery() {
  return {
    resources: { Helion: 0, Ferrite: 0, Xenodata: 0 },
    log: [],
    scanPulse: null,   // { x, y, radius, age } while the ring expands
    scanCooldown: 0,
    banner: null,      // { text, sub, age, duration } big centre message
    flash: null,       // planet id whose survey just landed
  };
}

/** Append a line to the discovery log, newest first, capped at 9 lines. */
export function logFind(discovery, text) {
  discovery.log.unshift(text);
  if (discovery.log.length > 9) discovery.log.length = 9;
}

/** Show a big centre banner for a few seconds. */
export function showBanner(discovery, text, sub, duration = 3.2) {
  discovery.banner = { text, sub, age: 0, duration };
}

/**
 * Fire a scan pulse from the ship. Costs fuel; reveals every world inside
 * the pulse radius as scanned, and logs what it found.
 */
export function fireScan(discovery, world, ship) {
  if (discovery.scanCooldown > 0) return { ok: false, reason: 'recharging' };
  if (ship.fuel < SCAN.cost) return { ok: false, reason: 'no fuel' };
  ship.fuel -= SCAN.cost;
  discovery.scanCooldown = SCAN.cooldown;
  discovery.scanPulse = { x: ship.x, y: ship.y, radius: 0, age: 0 };

  const found = [];
  for (const p of world.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d <= SCAN.radius + p.radius && !p.scanned) {
      p.scanned = true;
      found.push(p);
    }
  }
  if (found.length === 0) {
    logFind(discovery, 'SCAN — no new worlds in range.');
  } else {
    for (const p of found) {
      logFind(discovery, `SCAN — ${p.name}: ${p.resource} deposit, ${p.hazard.toLowerCase()}.`);
    }
  }
  return { ok: true, found };
}

/**
 * Survey the nearest world when in range. Collects its resources, marks it
 * surveyed, counts the Atlas down, and logs the find.
 */
export function surveyWorld(discovery, world, ship) {
  let target = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.radius;
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target || bestD > SURVEY.range) return { ok: false, reason: 'too far' };
  if (target.surveyed) return { ok: false, reason: 'already surveyed' };

  target.surveyed = true;
  target.scanned = true;
  discovery.resources[target.resource] += target.amount;
  world.surveyedCount += 1;
  discovery.flash = target.id;
  logFind(discovery, `SURVEYED ${target.name} — +${target.amount} ${target.resource}. Atlas ${world.surveyedCount}/${world.atlasSize}.`);
  if (world.surveyedCount >= world.atlasSize) {
    showBanner(discovery, 'ATLAS COMPLETE', 'All seven worlds charted. The Veil Reach is yours, Captain.', 6);
  } else {
    showBanner(discovery, `${target.name.toUpperCase()} SURVEYED`, `+${target.amount} ${target.resource} secured — ${world.atlasSize - world.surveyedCount} world${world.atlasSize - world.surveyedCount === 1 ? '' : 's'} left in the Atlas`, 2.6);
  }
  return { ok: true, planet: target };
}

/** Advance scan pulse, cooldown and banner timers. */
export function stepDiscovery(discovery, dt) {
  discovery.scanCooldown = Math.max(0, discovery.scanCooldown - dt);
  if (discovery.scanPulse) {
    discovery.scanPulse.age += dt;
    discovery.scanPulse.radius = (discovery.scanPulse.age / SCAN.ringTime) * SCAN.radius;
    if (discovery.scanPulse.age >= SCAN.ringTime) discovery.scanPulse = null;
  }
  if (discovery.banner) {
    discovery.banner.age += dt;
    if (discovery.banner.age >= discovery.banner.duration) discovery.banner = null;
  }
  if (discovery.flash) discovery.flash = null;
}

/** Total resources collected, for the HUD. */
export function totalResources(discovery) {
  return RESOURCES.reduce((sum, r) => sum + discovery.resources[r], 0);
}
