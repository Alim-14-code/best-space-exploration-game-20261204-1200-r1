// ASTRAEUS DRIFT — central tuning constants. One place for every number the
// other modules share: world size, ship physics, fuel, scan, hazards, time.
export const GAME_TITLE = 'ASTRAEUS DRIFT';
export const SHIP_NAME = 'Kestrel';

// World: a single star chart, the Veil Reach, in world units.
export const WORLD = { width: 3600, height: 2600 };

// Ship physics: Newtonian thrust with a whisper of drag so the ship can stop.
export const SHIP = {
  radius: 14,
  thrust: 260,          // acceleration, units / s^2
  turnRate: 3.4,        // radians / s
  brake: 200,           // deceleration when braking
  drag: 0.12,           // velocity lost per second (fraction)
  maxSpeed: 420,
  fuelMax: 100,
  thrustBurn: 6.5,      // fuel per second of thrust
  hullMax: 100,
};

// Scan pulse: cost, reach, and how long the ring stays visible.
export const SCAN = {
  cost: 2,
  radius: 520,
  ringTime: 1.1,
  cooldown: 0.8,
};

// Survey: how close you must be to a world to survey it, and what it pays.
export const SURVEY = { range: 150 };

// Hazards.
export const ASTEROID = { count: 90, minRadius: 5, maxRadius: 16, hitDamage: 9, hitCooldown: 0.7 };
export const FLARE = { drainPerSecond: 7 };

// Time: one sol is a full survey day.
export const SOL_SECONDS = 45;

// Resources found on the seven worlds.
export const RESOURCES = ['Helion', 'Ferrite', 'Xenodata'];

// Win condition: survey every world in the Atlas.
export const ATLAS_SIZE = 7;

// Canvas: the game renders at the window size; screenshots are 1280x800.
export const VIEW = { width: 1280, height: 800 };

// Colours for the fiction: deep space, HUD amber, log cyan.
export const COLORS = {
  spaceTop: '#05060f',
  spaceBottom: '#0a1026',
  hudPanel: 'rgba(6, 12, 28, 0.82)',
  hudBorder: '#2e4a7a',
  hudText: '#cfe6ff',
  hudAmber: '#ffc857',
  hudCyan: '#5fe3e0',
  hudGreen: '#7dff9a',
  hudRed: '#ff6b6b',
  logText: '#9fd8c9',
};
