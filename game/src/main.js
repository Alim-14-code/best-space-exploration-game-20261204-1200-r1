// ASTRAEUS DRIFT — game loop and state. Owns the screens (title, play,
// pause, win, over), the sol clock, and wires input, physics, scan and
// render together. `?demo=` stages a screenshot scene instead of the title.
import { SOL_SECONDS } from './config.js';
import { createWorld } from './world.js';
import { createShip, createInput, keyDown, keyUp, consumePress, clearPresses, stepShip, surveyTarget } from './ship.js';
import { createDiscovery, fireScan, surveyWorld, stepDiscovery, logFind } from './scan.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_WIN, SCREEN_OVER } from './render.js';
import { stageDemo } from './shots.js';
import { createAudio, ensureAudio, soundScan, soundSurvey, soundHit, soundAlarm, soundWin, soundLose, soundClick, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

/** Build a fresh game: world, ship, discoveries, clock, screen. */
export function createGame() {
  const world = createWorld();
  return {
    world,
    ship: createShip(world.home),
    discovery: createDiscovery(),
    input: createInput(),
    audio: createAudio(),
    screen: SCREEN_TITLE,
    sol: 1,
    elapsed: 0,
    time: 0,
    surveyTarget: null,
    demo: null,
    alarmCooldown: 0,
  };
}

let game = createGame();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function restart() {
  game = createGame();
  game.screen = SCREEN_PLAY;
  logFind(game.discovery, 'LAUNCH — Kestrel departed Anchorage Station.');
  announce('Launched. Survey all seven worlds to complete the Atlas.');
}

function launchFromTitle() {
  ensureAudio(game.audio);
  soundClick(game.audio);
  game.screen = SCREEN_PLAY;
  logFind(game.discovery, 'LAUNCH — Kestrel departed Anchorage Station.');
  announce('Launched. Survey all seven worlds to complete the Atlas.');
}

function endGame(win) {
  game.screen = win ? SCREEN_WIN : SCREEN_OVER;
  if (win) soundWin(game.audio);
  else soundLose(game.audio);
  announce(win ? 'Atlas complete. All seven worlds charted.' : 'Mission lost.');
}

function handleActionKeys() {
  const input = game.input;
  if (consumePress(input, 'KeyM')) {
    const muted = toggleMute(game.audio);
    announce(muted ? 'Sound muted.' : 'Sound on.');
    return;
  }
  if (consumePress(input, 'KeyR')) {
    if (game.screen !== SCREEN_TITLE) restart();
    return;
  }
  if (game.screen === SCREEN_TITLE) {
    if (consumePress(input, 'Enter') || consumePress(input, 'Space')) launchFromTitle();
    return;
  }
  if (game.screen === SCREEN_PLAY) {
    if (consumePress(input, 'KeyP') || consumePress(input, 'Escape')) {
      game.screen = SCREEN_PAUSE;
      announce('Paused.');
      return;
    }
    if (consumePress(input, 'KeyE')) {
      const result = fireScan(game.discovery, game.world, game.ship);
      if (result.ok) {
        soundScan(game.audio);
        announce(result.found.length > 0 ? `Scan revealed ${result.found.map((p) => p.name).join(', ')}.` : 'Scan complete. No new worlds in range.');
      } else if (result.reason === 'no fuel') {
        announce('Not enough fuel to scan.');
      }
      return;
    }
    if (consumePress(input, 'KeyF')) {
      const target = surveyTarget(game.world, game.ship);
      if (target.inRange && target.planet && !target.planet.surveyed) {
        const result = surveyWorld(game.discovery, game.world, game.ship);
        if (result.ok) {
          soundSurvey(game.audio);
          announce(`${result.planet.name} surveyed. Atlas ${game.world.surveyedCount} of ${game.world.atlasSize}.`);
          if (game.world.surveyedCount >= game.world.atlasSize) endGame(true);
        }
      } else {
        announce('No world in survey range. Fly closer.');
      }
      return;
    }
    return;
  }
  if (game.screen === SCREEN_PAUSE) {
    if (consumePress(input, 'KeyP') || consumePress(input, 'Escape')) {
      game.screen = SCREEN_PLAY;
      announce('Resumed.');
    }
  }
}

function step(dt) {
  game.time += dt;
  game.alarmCooldown = Math.max(0, game.alarmCooldown - dt);
  handleActionKeys();

  if (game.screen === SCREEN_PLAY) {
    game.elapsed += dt;
    const sol = 1 + Math.floor(game.elapsed / SOL_SECONDS);
    if (sol !== game.sol) {
      game.sol = sol;
      logFind(game.discovery, `SOL ${sol} — a new survey day begins.`);
    }
    // Mouse steers the nose toward the cursor (not in a staged demo scene,
    // where the ship keeps the pose the scene set for it).
    const rect = canvas.getBoundingClientRect();
    const camX = Math.max(0, Math.min(3600 - rect.width, game.ship.x - rect.width / 2));
    const camY = Math.max(0, Math.min(2600 - rect.height, game.ship.y - rect.height / 2));
    const worldMouseX = game.input.mouseX + camX;
    const worldMouseY = game.input.mouseY + camY;
    if (!game.demo && !game.input.keys.has('KeyA') && !game.input.keys.has('KeyD')) {
      const dx = worldMouseX - game.ship.x;
      const dy = worldMouseY - game.ship.y;
      if (Math.hypot(dx, dy) > 30) {
        const targetAngle = Math.atan2(dy, dx);
        let diff = targetAngle - game.ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        game.ship.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
      }
    }
    const events = stepShip(game.ship, game.input, game.world, dt, game.time);
    for (const e of events) {
      if (e.type === 'asteroid') {
        soundHit(game.audio);
        logFind(game.discovery, `IMPACT — asteroid strike, hull -${e.damage}.`);
      } else if (e.type === 'flare' && game.alarmCooldown <= 0) {
        soundAlarm(game.audio);
        logFind(game.discovery, 'WARNING — solar flare burning the hull. Get clear!');
        game.alarmCooldown = 4;
      }
    }
    if (game.input.mouseDown) {
      game.input.mouseDown = false;
      const result = fireScan(game.discovery, game.world, game.ship);
      if (result.ok) soundScan(game.audio);
    }
    // In a staged demo scene the scan ring and banner hold their pose.
    if (!game.demo) stepDiscovery(game.discovery, dt);
    game.surveyTarget = surveyTarget(game.world, game.ship);
    if (game.ship.hull <= 0 || game.ship.stranded) endGame(false);
  } else if (game.screen === SCREEN_TITLE || game.screen === SCREEN_WIN || game.screen === SCREEN_OVER) {
    // Idle drift behind the overlay screens: asteroids tumble on.
    for (const a of game.world.asteroids) {
      a.angle += a.spin * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
    }
    if (!game.demo) stepDiscovery(game.discovery, dt);
  }
  clearPresses(game.input);
}

let last = performance.now();
function frame(now) {
  // Clamp dt at zero too: the first frame's timestamp can precede the one
  // taken at load, and a negative step would rewind the sol clock.
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  step(dt);
  const rect = canvas.getBoundingClientRect();
  render(ctx, game, rect.width, rect.height, game.time);
  requestAnimationFrame(frame);
}

// ---- input wiring ----
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  ensureAudio(game.audio);
  keyDown(game.input, e.code);
});
window.addEventListener('keyup', (e) => keyUp(game.input, e.code));
window.addEventListener('mousemove', (e) => {
  game.input.mouseX = e.clientX;
  game.input.mouseY = e.clientY;
});
window.addEventListener('mousedown', (e) => {
  ensureAudio(game.audio);
  if (game.screen === SCREEN_TITLE) { launchFromTitle(); return; }
  if (game.screen === SCREEN_PLAY) game.input.mouseDown = true;
});
window.addEventListener('blur', () => {
  if (game.screen === SCREEN_PLAY) game.screen = SCREEN_PAUSE;
});

// ---- demo staging for screenshots ----
const params = new URLSearchParams(window.location.search);
const demo = params.get('demo');
if (demo) {
  game.demo = demo;
  game.screen = stageDemo(demo, game);
  game.surveyTarget = surveyTarget(game.world, game.ship);
  announce(`Demo scene: ${demo}.`);
}

requestAnimationFrame(frame);
