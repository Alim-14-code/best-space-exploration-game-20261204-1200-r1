// ASTRAEUS DRIFT — all canvas drawing: the star chart, the ship, the HUD,
// the discovery log, the minimap and every screen. Nothing here touches
// game state; it only paints what the loop hands it.
import { COLORS, VIEW, SHIP, SCAN, SURVEY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

/** Camera: follows the ship, clamped so the view never leaves the chart. */
export function cameraFor(ship, viewW, viewH) {
  return {
    x: Math.max(0, Math.min(3600 - viewW, ship.x - viewW / 2)),
    y: Math.max(0, Math.min(2600 - viewH, ship.y - viewH / 2)),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, fraction))), h - 2);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawPlanet(ctx, p, cam, time, inRange) {
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, p.radius * 0.6, sx, sy, p.radius * 1.7);
  glow.addColorStop(0, p.color + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Body: vertical shade from light to dark, so it reads as a sphere.
  const body = ctx.createLinearGradient(sx - p.radius, sy - p.radius, sx + p.radius, sy + p.radius);
  body.addColorStop(0, p.color);
  body.addColorStop(1, p.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.fill();

  // Craters and surface marks.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (const c of p.craterSpots) {
    ctx.beginPath();
    ctx.arc(sx + c.x, sy + c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ring, tilted, for the ringed worlds.
  if (p.ring) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(230, 210, 160, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230, 210, 160, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.95, p.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Moons.
  for (let i = 0; i < p.moons; i += 1) {
    const a = time * 0.25 + i * 2.1;
    const mx = sx + Math.cos(a) * (p.radius + 26 + i * 12);
    const my = sy + Math.sin(a) * (p.radius + 26 + i * 12);
    ctx.fillStyle = '#c8ccd8';
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Surveyed worlds wear a green ring; the in-range one pulses gold.
  if (p.surveyed) {
    ctx.strokeStyle = COLORS.hudGreen;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
  } else if (inRange) {
    ctx.strokeStyle = COLORS.hudAmber;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius + 10 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Label: name always; data only once scanned, "???" before that.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#eaf3ff';
  ctx.fillText(p.name.toUpperCase(), sx, sy - p.radius - 26);
  ctx.font = '12px monospace';
  if (p.surveyed) {
    ctx.fillStyle = COLORS.hudGreen;
    ctx.fillText('✓ SURVEYED', sx, sy - p.radius - 10);
  } else if (p.scanned) {
    ctx.fillStyle = COLORS.hudCyan;
    ctx.fillText(`${p.resource} · ${p.amount} units`, sx, sy - p.radius - 10);
  } else {
    ctx.fillStyle = '#8fa3c0';
    ctx.fillText('??? — scan me (E)', sx, sy - p.radius - 10);
  }
}

function drawShip(ctx, ship, cam, time) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flicker - 12, 0);
    flame.addColorStop(0, '#ffd76a');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flicker - 12, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long survey-ship silhouette, amber stripe, cyan cockpit.
  ctx.fillStyle = '#dfe6f2';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-16, -4);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(-12, -2, 16, 4);
  ctx.fillStyle = '#5fe3e0';
  ctx.beginPath();
  ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Flare warning ring while inside a solar flare.
  if (ship.inFlare) {
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, SHIP.radius + 12 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHud(ctx, game, viewW) {
  const { ship, discovery, world, sol, screen } = game;
  // Top bar.
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(0, 0, viewW, 44);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.beginPath();
  ctx.moveTo(0, 44.5);
  ctx.lineTo(viewW, 44.5);
  ctx.stroke();

  ctx.fillStyle = COLORS.hudAmber;
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ASTRAEUS DRIFT', 14, 23);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '12px monospace';
  ctx.fillText(`SOL ${sol}  ·  ATLAS ${world.surveyedCount}/${world.atlasSize}`, 210, 23);

  bar(ctx, 420, 12, 170, 20, ship.fuel / 100, ship.fuel < 25 ? COLORS.hudRed : COLORS.hudAmber, `FUEL ${Math.ceil(ship.fuel)}`);
  bar(ctx, 600, 12, 170, 20, ship.hull / 100, ship.hull < 30 ? COLORS.hudRed : COLORS.hudGreen, `HULL ${Math.ceil(ship.hull)}`);

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudCyan;
  ctx.font = 'bold 13px monospace';
  const r = discovery.resources;
  ctx.fillText(`⬢ Helion ${r.Helion}   ◆ Ferrite ${r.Ferrite}   ✦ Xenodata ${r.Xenodata}`, viewW - 14, 23);
  ctx.textAlign = 'left';

  if (ship.fuel < 25 && screen === SCREEN_PLAY) {
    ctx.fillStyle = Math.sin(Date.now() / 200) > 0 ? COLORS.hudRed : '#ffb0b0';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — every burn counts', viewW / 2, 64);
    ctx.textAlign = 'left';
  }
}

function drawLog(ctx, discovery, viewH) {
  const x = 14;
  const y = 58;
  const w = 330;
  const lineH = 17;
  // Wrap each log line to the panel width first, so the panel is exactly as
  // tall as the wrapped text it holds — long scan reports never run off
  // the panel's right edge or past its bottom.
  ctx.font = '11px monospace';
  const maxW = w - 24;
  const wrapped = [];
  if (discovery.log.length === 0) {
    wrapped.push({ text: 'No finds yet. Scan (E) to reveal a world.', first: true });
  } else {
    discovery.log.forEach((line, i) => {
      let rest = line;
      let first = true;
      while (rest.length > 0 && ctx.measureText(rest).width > maxW) {
        let cut = rest.length;
        while (cut > 0 && ctx.measureText(rest.slice(0, cut)).width > maxW) cut -= 1;
        const breakAt = rest.lastIndexOf(' ', cut);
        const take = breakAt > 8 ? breakAt : cut;
        wrapped.push({ text: rest.slice(0, take), first: first && i === 0 });
        first = false;
        rest = rest.slice(take).trimStart();
      }
      wrapped.push({ text: rest, first: first && i === 0 });
    });
  }
  const h = 30 + wrapped.length * lineH + 8;
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, Math.max(64, h), 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.stroke();
  ctx.fillStyle = COLORS.hudCyan;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('— DISCOVERY LOG —', x + 12, y + 20);
  ctx.font = '11px monospace';
  wrapped.forEach((entry, i) => {
    ctx.fillStyle = entry.first ? '#e8fff2' : COLORS.logText;
    ctx.fillText(entry.text, x + 12, y + 42 + i * lineH);
  });
  // Controls reminder under the log.
  const cy = y + Math.max(64, h) + 18;
  ctx.fillStyle = '#8fa3c0';
  ctx.font = '11px monospace';
  ctx.fillText('W thrust · A/D turn · S brake', x + 2, cy);
  ctx.fillText('E / click scan · F survey · P pause · M mute', x + 2, cy + 15);
}

function drawMinimap(ctx, world, ship, viewW, viewH) {
  const w = 190;
  const h = 132;
  const x = viewW - w - 14;
  const y = viewH - h - 14;
  const sx = w / 3600;
  const sy = h / 2600;
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.stroke();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('VEIL REACH — CHART', x + 10, y + 16);
  for (const f of world.flareZones) {
    ctx.fillStyle = 'rgba(255, 120, 60, 0.35)';
    ctx.beginPath();
    ctx.arc(x + f.x * sx, y + 22 + f.y * sy * ((h - 26) / h), f.radius * sx, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of world.planets) {
    ctx.fillStyle = p.surveyed ? COLORS.hudGreen : p.scanned ? COLORS.hudCyan : '#8fa3c0';
    ctx.beginPath();
    ctx.arc(x + p.x * sx, y + 22 + p.y * sy * ((h - 26) / h), p.surveyed ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship marker: white triangle, always on top.
  const mx = x + ship.x * sx;
  const my = y + 22 + ship.y * sy * ((h - 26) / h);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(mx, my - 6);
  ctx.lineTo(mx + 5, my + 5);
  ctx.lineTo(mx - 5, my + 5);
  ctx.closePath();
  ctx.fill();
}

function drawSurveyPrompt(ctx, target, viewW, viewH) {
  if (!target.planet || !target.inRange || target.planet.surveyed) return;
  ctx.fillStyle = COLORS.hudPanel;
  const text = `Press F — SURVEY ${target.planet.name.toUpperCase()} (+${target.planet.amount} ${target.planet.resource})`;
  ctx.font = 'bold 15px monospace';
  const w = ctx.measureText(text).width + 36;
  roundRect(ctx, (viewW - w) / 2, viewH - 92, w, 40, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudAmber;
  ctx.stroke();
  ctx.fillStyle = COLORS.hudAmber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, viewW / 2, viewH - 71);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, banner, viewW) {
  if (!banner) return;
  const fade = banner.age < 0.4 ? banner.age / 0.4 : banner.age > banner.duration - 0.6 ? Math.max(0, (banner.duration - banner.age) / 0.6) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px monospace';
  ctx.fillStyle = COLORS.hudAmber;
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 12;
  ctx.fillText(banner.text, viewW / 2, 190);
  ctx.shadowBlur = 0;
  ctx.font = '15px monospace';
  ctx.fillStyle = '#eaf3ff';
  ctx.fillText(banner.sub, viewW / 2, 222);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawScreenOverlay(ctx, game, viewW, viewH) {
  const { screen, discovery, world, sol } = game;
  if (screen === SCREEN_PLAY) return;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = COLORS.hudAmber;
    ctx.font = 'bold 54px monospace';
    ctx.fillText('ASTRAEUS DRIFT', viewW / 2, 210);
    ctx.fillStyle = COLORS.hudCyan;
    ctx.font = '18px monospace';
    ctx.fillText('Chart the Veil Reach — survey all seven worlds, Captain.', viewW / 2, 252);
    ctx.fillStyle = '#eaf3ff';
    ctx.font = '15px monospace';
    const lines = [
      'You pilot the survey ship Kestrel from Anchorage Station.',
      'Thrust costs fuel. Scan (E) to reveal a world, then fly close',
      'and press F to survey it. Dodge the asteroid belt and the',
      'solar flares — hull 0, or stranded on empty tanks, ends the run.',
      '',
      'W thrust · A/D turn · S brake · E / click scan · F survey',
      'P pause · M mute · R restart',
      '',
      'Press ENTER or click to launch.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, viewW / 2, 300 + i * 26));
    ctx.fillStyle = '#8fa3c0';
    ctx.font = '12px monospace';
    ctx.fillText('Seven worlds. One Atlas. No second tank.', viewW / 2, 300 + lines.length * 26 + 8);
  } else if (screen === SCREEN_PAUSE) {
    ctx.fillStyle = '#eaf3ff';
    ctx.font = 'bold 40px monospace';
    ctx.fillText('PAUSED', viewW / 2, 300);
    ctx.font = '15px monospace';
    ctx.fillText('P to resume · R to restart', viewW / 2, 344);
  } else if (screen === SCREEN_WIN) {
    ctx.fillStyle = COLORS.hudGreen;
    ctx.font = 'bold 48px monospace';
    ctx.fillText('ATLAS COMPLETE', viewW / 2, 220);
    ctx.fillStyle = '#eaf3ff';
    ctx.font = '17px monospace';
    ctx.fillText(`All seven worlds charted in ${sol} sol${sol === 1 ? '' : 's'}. The Veil Reach is mapped.`, viewW / 2, 266);
    const r = discovery.resources;
    ctx.font = '15px monospace';
    ctx.fillText(`Helion ${r.Helion} · Ferrite ${r.Ferrite} · Xenodata ${r.Xenodata}`, viewW / 2, 306);
    ctx.fillText('Press R to fly again.', viewW / 2, 348);
  } else if (screen === SCREEN_OVER) {
    ctx.fillStyle = COLORS.hudRed;
    ctx.font = 'bold 48px monospace';
    ctx.fillText('MISSION LOST', viewW / 2, 220);
    ctx.fillStyle = '#eaf3ff';
    ctx.font = '17px monospace';
    const cause = game.ship.hull <= 0 ? 'The Kestrel broke apart.' : 'Out of fuel, adrift in the dark.';
    ctx.fillText(cause, viewW / 2, 266);
    ctx.font = '15px monospace';
    ctx.fillText(`Atlas ${world.surveyedCount}/${world.atlasSize} · Sol ${sol} · Press R to try again.`, viewW / 2, 306);
  }
  ctx.textAlign = 'left';
}

/** Paint one frame: world, ship, HUD, log, minimap, banner, overlay screens. */
export function render(ctx, game, viewW, viewH, time) {
  const { world, ship, discovery } = game;
  // Deep-space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, viewH);
  bg.addColorStop(0, COLORS.spaceTop);
  bg.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  const cam = cameraFor(ship, viewW, viewH);

  // Nebulae, then stars (twinkling), both parallax-free in world space.
  for (const n of world.nebulae) {
    ctx.fillStyle = n.color;
    ctx.beginPath();
    ctx.arc(n.x - cam.x, n.y - cam.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stars) {
    const a = 0.45 + 0.4 * Math.sin(time * 1.5 + s.twinkle);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? '#ffe9c4' : '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x - cam.x, s.y - cam.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Chart border: the edge of the known map.
  ctx.strokeStyle = 'rgba(90, 140, 220, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(-cam.x, -cam.y, 3600, 2600);
  ctx.setLineDash([]);

  // Solar-flare zones: pulsing orange danger circles.
  for (const f of world.flareZones) {
    const pulse = 0.10 + 0.05 * Math.sin(time * 2.2 + f.x);
    ctx.fillStyle = `rgba(255, 110, 40, ${pulse})`;
    ctx.beginPath();
    ctx.arc(f.x - cam.x, f.y - cam.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 140, 60, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(f.x - cam.x, f.y - cam.y, f.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffb27a';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.label, f.x - cam.x, f.y - cam.y - f.radius + 18);
    ctx.textAlign = 'left';
  }

  // Anchorage Station: home base, a ringed dock.
  const hx = world.home.x - cam.x;
  const hy = world.home.y - cam.y;
  ctx.strokeStyle = '#7fb2ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hx, hy, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2e4a7a';
  ctx.beginPath();
  ctx.arc(hx, hy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe6ff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ANCHORAGE STATION', hx, hy - 46);
  ctx.textAlign = 'left';

  // Asteroids: tumbling grey rock.
  for (const a of world.asteroids) {
    ctx.save();
    ctx.translate(a.x - cam.x, a.y - cam.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = '#8d94a6';
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const ang = (i / 7) * Math.PI * 2;
      const rr = a.r * (0.75 + ((i * 29) % 40) / 100);
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Planets, with the survey prompt target highlighted.
  const target = game.surveyTarget;
  for (const p of world.planets) {
    drawPlanet(ctx, p, cam, time, target && target.planet === p && target.inRange);
  }

  // Scan pulse ring.
  if (discovery.scanPulse) {
    const sp = discovery.scanPulse;
    const alpha = Math.max(0, 1 - sp.age / SCAN.ringTime);
    ctx.strokeStyle = `rgba(95, 227, 224, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sp.x - cam.x, sp.y - cam.y, sp.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(95, 227, 224, ${alpha * 0.4})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sp.x - cam.x, sp.y - cam.y, sp.radius * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawShip(ctx, ship, cam, time);

  // HUD, log, minimap and prompts sit above the world.
  drawHud(ctx, game, viewW);
  drawLog(ctx, discovery, viewH);
  drawMinimap(ctx, world, ship, viewW, viewH);
  if (game.screen === SCREEN_PLAY) drawSurveyPrompt(ctx, target, viewW, viewH);
  // The banner is a play-screen moment: the win and game-over overlays
  // already carry their own titles, and drawing both would double them.
  if (game.screen === SCREEN_PLAY) drawBanner(ctx, discovery.banner, viewW);
  drawScreenOverlay(ctx, game, viewW, viewH);
}
