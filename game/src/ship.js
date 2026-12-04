// ASTRAEUS DRIFT — the survey ship Kestrel: Newtonian physics and input.
// Thrust accelerates, nothing stops the ship except drag and the brake key,
// so every burn spends fuel and every route is a decision.
import { SHIP, WORLD, SCAN, SURVEY, ASTEROID, FLARE } from './config.js';
import { nearestPlanet, inFlareZone } from './world.js';

/** Fresh ship state at Anchorage Station, nose pointing at the chart. */
export function createShip(home) {
  return {
    x: home.x + 60,
    y: home.y,
    vx: 0,
    vy: 0,
    angle: -0.4,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    turning: 0,
    asteroidCooldown: 0,
    inFlare: false,
    stranded: false,
  };
}

/** Keys currently held, and the mouse position in screen pixels. */
export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    pressed: new Set(), // keys pressed since the last step (edge-triggered)
  };
}

export function keyDown(input, code) {
  input.keys.add(code);
  input.pressed.add(code);
}
export function keyUp(input, code) {
  input.keys.delete(code);
}
/** True once for a key pressed since the last step, then consumed. */
export function consumePress(input, code) {
  if (input.pressed.has(code)) { input.pressed.delete(code); return true; }
  return false;
}
export function clearPresses(input) {
  input.pressed.clear();
}

/**
 * One physics step. `dt` in seconds. Returns events for the game loop:
 * asteroid hits and flare exposure, so the loop can log and sound them.
 */
export function stepShip(ship, input, world, dt, time) {
  const events = [];
  const k = input.keys;
  const thrustKey = k.has('KeyW') || k.has('ArrowUp');
  const brakeKey = k.has('KeyS') || k.has('ArrowDown');
  const leftKey = k.has('KeyA') || k.has('ArrowLeft');
  const rightKey = k.has('KeyD') || k.has('ArrowRight');

  // Mouse steers: the nose follows the cursor; A/D turn as well.
  ship.turning = (rightKey ? 1 : 0) - (leftKey ? 1 : 0);
  if (ship.turning !== 0) ship.angle += ship.turning * SHIP.turnRate * dt;

  // Thrust burns fuel and pushes the ship along its nose.
  ship.thrusting = false;
  if (thrustKey && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
    ship.thrusting = true;
  }

  // Brake: a retro burn that also costs a little fuel.
  if (brakeKey && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= nx * cut;
      ship.vy -= ny * cut;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * 0.4 * dt);
    }
  }

  // Drag and speed cap, then drift.
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The chart has edges: bounce softly off them, it costs no hull.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Planets are solid: bounce off their surface, it costs no hull.
  for (const p of world.planets) {
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = p.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = p.x + nx * min;
      ship.y = p.y + ny * min;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot < 0) { ship.vx -= 1.6 * dot * nx; ship.vy -= 1.6 * dot * ny; }
    }
  }

  // Asteroids: a hit dents the hull and shoves the ship away.
  ship.asteroidCooldown = Math.max(0, ship.asteroidCooldown - dt);
  for (const a of world.asteroids) {
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < a.r + SHIP.radius && ship.asteroidCooldown <= 0) {
      ship.hull = Math.max(0, ship.hull - ASTEROID.hitDamage);
      ship.asteroidCooldown = ASTEROID.hitCooldown;
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx += nx * 120;
      ship.vy += ny * 120;
      events.push({ type: 'asteroid', damage: ASTEROID.hitDamage });
    }
  }

  // Solar flares: standing inside one steadily burns the hull.
  const flare = inFlareZone(world, ship.x, ship.y);
  ship.inFlare = flare !== null;
  if (flare) {
    ship.hull = Math.max(0, ship.hull - FLARE.drainPerSecond * dt);
    events.push({ type: 'flare', zone: flare.label });
  }

  // Stranded: out of fuel and barely moving means the mission is over.
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4) ship.stranded = true;

  return events;
}

/** The nearest planet, and whether the ship is close enough to survey it. */
export function surveyTarget(world, ship) {
  const { planet, distance } = nearestPlanet(world, ship.x, ship.y);
  return { planet, distance, inRange: distance <= SURVEY.range };
}

/** Scan cost in fuel, shared by scan.js and the HUD. */
export function scanCost() {
  return SCAN.cost;
}
