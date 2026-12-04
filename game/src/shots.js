// ASTRAEUS DRIFT — demo staging for screenshots. Each ?demo= scene sets up
// a readable staged moment of the real game (same world, same rules, same
// HUD): launch, a scan pulse, a fresh discovery, and the completed Atlas.
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';
import { logFind, showBanner } from './scan.js';

/** Place the ship near a planet, nose toward it, engines idle. */
function parkNear(game, planetId, distance) {
  const p = game.world.planets.find((w) => w.id === planetId);
  game.ship.x = p.x - p.radius - distance;
  game.ship.y = p.y + 30;
  game.ship.vx = 40;
  game.ship.vy = -8;
  game.ship.angle = Math.atan2(p.y - game.ship.y, p.x - game.ship.x);
  game.ship.thrusting = true;
  return p;
}

/** Mark a list of worlds surveyed and pay their resources into the log. */
function surveyMany(game, ids) {
  for (const id of ids) {
    const p = game.world.planets.find((w) => w.id === id);
    if (!p || p.surveyed) continue;
    p.surveyed = true;
    p.scanned = true;
    game.discovery.resources[p.resource] += p.amount;
    game.world.surveyedCount += 1;
    logFind(game.discovery, `SURVEYED ${p.name} — +${p.amount} ${p.resource}. Atlas ${game.world.surveyedCount}/${game.world.atlasSize}.`);
  }
}

/**
 * Stage the named demo scene on a fresh game and return the screen to draw.
 * Unknown names fall back to launch.
 */
export function stageDemo(name, game) {
  game.screen = SCREEN_PLAY;
  if (name === 'scan') {
    // Ship mid-scan beside Verdant: pulse ring expanding, data revealed.
    // Parked a little further out so Cinder's label still fits in frame.
    const p = parkNear(game, 'verdant', 330);
    p.scanned = true;
    game.discovery.scanPulse = { x: game.ship.x, y: game.ship.y, radius: 300, age: 0.55 };
    game.ship.fuel = 81;
    game.ship.hull = 94;
    logFind(game.discovery, 'LAUNCH — Kestrel departed Anchorage Station.');
    logFind(game.discovery, 'SCAN — Verdant: Xenodata deposit, spore clouds scramble the scanner.');
    logFind(game.discovery, 'SCAN — Cinder: Helion deposit, magma storms — hull burns near the surface.');
    game.world.planets.find((w) => w.id === 'cinder').scanned = true;
    return SCREEN_PLAY;
  }
  if (name === 'discovery') {
    // Just surveyed Aurelia: banner up, log full, resources in the HUD.
    surveyMany(game, ['cinder', 'verdant']);
    const p = parkNear(game, 'aurelia', 170);
    p.surveyed = true;
    p.scanned = true;
    game.discovery.resources[p.resource] += p.amount;
    game.world.surveyedCount += 1;
    logFind(game.discovery, `SURVEYED ${p.name} — +${p.amount} ${p.resource}. Atlas ${game.world.surveyedCount}/${game.world.atlasSize}.`);
    game.ship.fuel = 63;
    game.ship.hull = 88;
    showBanner(game.discovery, 'AURELIA SURVEYED', `+${p.amount} Helion secured — 4 worlds left in the Atlas`, 30);
    game.discovery.banner.age = 0.8;
    return SCREEN_PLAY;
  }
  if (name === 'atlas') {
    // Victory: every world surveyed, Atlas complete, full log.
    surveyMany(game, ['cinder', 'verdant', 'ferrum', 'glaciem', 'aurelia', 'nimbus', 'umbra']);
    game.ship.x = 1800;
    game.ship.y = 1300;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.angle = -0.4;
    game.ship.thrusting = false;
    game.ship.fuel = 41;
    game.ship.hull = 76;
    game.sol = 6;
    showBanner(game.discovery, 'ATLAS COMPLETE', 'All seven worlds charted. The Veil Reach is yours, Captain.', 30);
    game.discovery.banner.age = 1;
    game.screen = SCREEN_WIN;
    return SCREEN_WIN;
  }
  // launch (default): fresh departure, ship burning toward Cinder, log open.
  parkNear(game, 'cinder', 420);
  game.ship.fuel = 96;
  game.ship.hull = 100;
  game.world.planets.find((w) => w.id === 'cinder').scanned = true;
  logFind(game.discovery, 'LAUNCH — Kestrel departed Anchorage Station.');
  logFind(game.discovery, 'SCAN — Cinder: Helion deposit, magma storms — hull burns near the surface.');
  return SCREEN_PLAY;
}
