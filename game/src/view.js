// The play view: the cove from above around the player. Sandstone floor shaded by height, basalt
// walls with a cliff face, the sea over whatever lies below the tide, a lantern's reach, and the
// beacon's warm light running down the corridors that lead to it.
import { TILE, COLORS, FONT_SANS, HEIGHT_MAX, SIGHT } from './config.js';
import { WALL, FLOOR, CRACK } from './mazeGen.js';
import { ITEM_PICK } from './level.js';
import { tideAt } from './tide.js';
import { floorHeight } from './terrain.js';
import { cellHash } from './rng.js';

/** Art units per cell: sprites are drawn on a 40-unit cell and scaled to TILE screen pixels. */
const U = 40;
const ease = (t) => 1 - (1 - t) * (1 - t);
const mix = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
const rgb = (c, alpha = 1) => `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;

/** Where the player is drawn this frame, in cells, between the last cell and the next. */
export function playerDrawPos(dive) {
  const p = dive.player;
  const t = ease(p.progress);
  let x = p.fromX + (p.x - p.fromX) * t;
  let y = p.fromY + (p.y - p.fromY) * t;
  if (p.bump > 0) {
    const push = Math.sin((p.bump / 0.12) * Math.PI) * 0.12;
    x += p.facing[0] * push;
    y += p.facing[1] * push;
  }
  return { x, y };
}

/** Screen pixels per cell for a cove: small coves are drawn larger, never below TILE. */
export function tileSize(level) {
  return Math.max(TILE, Math.min(40, Math.floor(700 / level.size)));
}

/** The top-left of the view in screen pixels, following the player and kept inside the cove. */
export function cameraFor(dive, rect) {
  const { size } = dive.level;
  const tile = tileSize(dive.level);
  const pos = playerDrawPos(dive);
  const world = size * tile;
  const fit = (centre, span) => {
    if (world <= span) return (world - span) / 2;
    return Math.max(0, Math.min(world - span, centre - span / 2));
  };
  return { x: fit(pos.x * tile + tile / 2, rect.w), y: fit(pos.y * tile + tile / 2, rect.h) };
}

function drawFloor(ctx, level, i, x, y, sx, sy, light) {
  const h = floorHeight(level, i);
  const base = mix(COLORS.sandWet, COLORS.sandDry, Math.min(1, h / HEIGHT_MAX));
  ctx.fillStyle = rgb(mix([44, 52, 60], base, light));
  ctx.fillRect(sx, sy, U, U);
  ctx.fillStyle = `rgba(60,45,30,${0.16 * light})`;
  for (let k = 0; k < 3; k += 1) {
    const ox = cellHash(x, y, k) * (U - 4);
    const oy = cellHash(x, y, k + 7) * (U - 4);
    ctx.fillRect(sx + ox, sy + oy, 3, 2);
  }
  const g = level.grid;
  const s = level.size;
  if (y > 0 && g[i - s] !== FLOOR) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(sx, sy, U, 7);
  }
  // A ledge line wherever the rock steps up or down a whole height unit.
  ctx.strokeStyle = `rgba(70,52,34,${0.55 * light})`;
  ctx.lineWidth = 2;
  const band = Math.floor(h);
  if (x + 1 < s && g[i + 1] === FLOOR && Math.floor(floorHeight(level, i + 1)) !== band) {
    ctx.beginPath(); ctx.moveTo(sx + U - 1, sy + 3); ctx.lineTo(sx + U - 1, sy + U - 3); ctx.stroke();
  }
  if (y + 1 < s && g[i + s] === FLOOR && Math.floor(floorHeight(level, i + s)) !== band) {
    ctx.beginPath(); ctx.moveTo(sx + 3, sy + U - 1); ctx.lineTo(sx + U - 3, sy + U - 1); ctx.stroke();
  }
}

function drawWall(ctx, level, i, x, y, sx, sy, light) {
  const s = level.size;
  const openBelow = y + 1 < s && level.grid[i + s] !== WALL && level.grid[i + s] !== CRACK;
  ctx.fillStyle = light > 0.9 ? COLORS.wallTop : '#353d43';
  ctx.fillRect(sx, sy, U, U);
  if (openBelow) {
    ctx.fillStyle = COLORS.wall;
    ctx.fillRect(sx, sy + U - 11, U, 11);
    ctx.fillStyle = light > 0.9 ? COLORS.wallEdge : '#5b666d';
    ctx.fillRect(sx, sy + U - 12, U, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(sx + 4 + cellHash(x, y, 3) * 20, sy + 5 + cellHash(x, y, 4) * 14, 10, 6);
  // A pale rim wherever the rock meets open floor, so corridors read at any size.
  ctx.fillStyle = light > 0.9 ? 'rgba(200,214,220,0.5)' : 'rgba(200,214,220,0.28)';
  const open = (n) => level.grid[n] === FLOOR;
  if (y > 0 && open(i - s)) ctx.fillRect(sx, sy, U, 3);
  if (x > 0 && open(i - 1)) ctx.fillRect(sx, sy, 3, U);
  if (x + 1 < s && open(i + 1)) ctx.fillRect(sx + U - 3, sy, 3, U);
  if (level.grid[i] === CRACK) {
    ctx.strokeStyle = light > 0.9 ? COLORS.crack : '#857d6f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 9, sy + 4);
    ctx.lineTo(sx + 17, sy + 14);
    ctx.lineTo(sx + 13, sy + 20);
    ctx.lineTo(sx + 24, sy + 27);
    ctx.lineTo(sx + 22, sy + 33);
    ctx.moveTo(sx + 17, sy + 14);
    ctx.lineTo(sx + 28, sy + 10);
    ctx.stroke();
  }
}

function drawWater(ctx, level, i, x, y, sx, sy, tide, time, light) {
  const depth = tide - floorHeight(level, i);
  if (depth <= 0) return;
  const t = Math.min(1, depth / 2.5);
  ctx.fillStyle = rgb(mix(COLORS.sea, COLORS.seaDeep, t), (0.55 + 0.4 * Math.min(1, depth)) * (0.7 + 0.3 * light));
  ctx.fillRect(sx, sy, U, U);
  ctx.strokeStyle = `rgba(214,230,223,${0.22 * light})`;
  ctx.lineWidth = 1.5;
  const wave = (time * 0.6 + cellHash(x, y, 9)) % 1;
  ctx.beginPath();
  ctx.moveTo(sx + 6, sy + 10 + wave * 20);
  ctx.quadraticCurveTo(sx + 14, sy + 6 + wave * 20, sx + 22, sy + 10 + wave * 20);
  ctx.stroke();
  // Foam along edges where the water meets dry rock or a wall.
  const s = level.size;
  ctx.strokeStyle = `rgba(214,230,223,${0.65 * light})`;
  ctx.lineWidth = 2;
  const dry = (n) => level.grid[n] !== FLOOR || tide - floorHeight(level, n) <= 0;
  ctx.beginPath();
  if (y > 0 && dry(i - s)) { ctx.moveTo(sx, sy + 1); ctx.lineTo(sx + U, sy + 1); }
  if (y + 1 < s && dry(i + s)) { ctx.moveTo(sx, sy + U - 1); ctx.lineTo(sx + U, sy + U - 1); }
  if (x > 0 && dry(i - 1)) { ctx.moveTo(sx + 1, sy); ctx.lineTo(sx + 1, sy + U); }
  if (x + 1 < s && dry(i + 1)) { ctx.moveTo(sx + U - 1, sy); ctx.lineTo(sx + U - 1, sy + U); }
  ctx.stroke();
}

/**
 * The draft. Sea air moves through passages that go somewhere, in streaks toward the beacon; in a
 * dead-end branch it is still, and the rock there looks cold. You feel a dead end before you walk it.
 */
function drawAir(ctx, level, i, x, y, sx, sy, time) {
  if (level.stillAir[i]) {
    ctx.fillStyle = 'rgba(34,52,70,0.4)';
    ctx.fillRect(sx, sy, U, U);
    ctx.fillStyle = 'rgba(190,210,225,0.18)';
    ctx.fillRect(sx + U / 2 - 1.5, sy + U / 2 - 1.5, 3, 3);
    return;
  }
  const d = level.distToExit[i];
  if (d < 0) return;
  const s = level.size;
  let dir = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = i + dy * s + dx;
    if (level.grid[n] === FLOOR && level.distToExit[n] === d - 1) dir = [dx, dy];
  }
  if (d < 16) {
    ctx.fillStyle = `rgba(240,181,69,${0.16 * (1 - d / 16)})`;
    ctx.fillRect(sx, sy, U, U);
  }
  if (!dir) return;
  ctx.strokeStyle = 'rgba(250,242,222,0.8)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k < 2; k += 1) {
    const t = (time * 0.9 + k * 0.5 + cellHash(x, y, 5) * 0.5) % 1;
    const along = -U / 2 + t * U;
    const side = (k === 0 ? -1 : 1) * (6 + cellHash(x, y, k + 11) * 6);
    const cx = sx + U / 2 + dir[0] * along + dir[1] * side;
    const cy = sy + U / 2 + dir[1] * along + dir[0] * side;
    ctx.moveTo(cx - dir[0] * 6, cy - dir[1] * 6);
    ctx.lineTo(cx + dir[0] * 6, cy + dir[1] * 6);
  }
  ctx.stroke();
}

function drawPlank(ctx, sx, sy) {
  ctx.fillStyle = COLORS.wood;
  for (let k = 0; k < 3; k += 1) ctx.fillRect(sx + 4, sy + 6 + k * 10, U - 8, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let k = 0; k < 3; k += 1) ctx.fillRect(sx + 4, sy + 12 + k * 10, U - 8, 2);
}

function drawCairn(ctx, sx, sy) {
  const cx = sx + U / 2;
  ctx.fillStyle = '#6f6a60';
  ctx.beginPath(); ctx.ellipse(cx, sy + 29, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8b857a';
  ctx.beginPath(); ctx.ellipse(cx + 1, sy + 21, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a49e92';
  ctx.beginPath(); ctx.ellipse(cx - 1, sy + 14, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
}

function drawItem(ctx, kind, sx, sy, time) {
  const bob = Math.sin(time * 3) * 1.5;
  if (kind === ITEM_PICK) {
    ctx.strokeStyle = COLORS.wood; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx + 12, sy + 30 + bob); ctx.lineTo(sx + 27, sy + 12 + bob); ctx.stroke();
    ctx.strokeStyle = '#c9ccc6'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx + 18, sy + 7 + bob); ctx.quadraticCurveTo(sx + 30, sy + 8 + bob, sx + 34, sy + 18 + bob); ctx.stroke();
  } else {
    ctx.save();
    ctx.translate(sx + U / 2, sy + U / 2 + bob);
    ctx.rotate(-0.5);
    ctx.fillStyle = COLORS.wood; ctx.fillRect(-14, -4, 28, 8);
    ctx.fillStyle = '#a8794c'; ctx.fillRect(-14, -4, 28, 2);
    ctx.restore();
  }
}

function drawBeacon(ctx, sx, sy, time, lit, charted) {
  const cx = sx + U / 2;
  const cy = sy + U / 2;
  const reach = U * (charted ? 2.2 : 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, reach);
  glow.addColorStop(0, `rgba(240,181,69,${lit ? 0.8 : 0.5})`);
  glow.addColorStop(1, 'rgba(240,181,69,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - reach, cy - reach, reach * 2, reach * 2);
  if (charted) {
    ctx.fillStyle = '#5a4a3a';
    for (let k = 0; k < 4; k += 1) ctx.fillRect(sx + 6 + k * 2, sy + 30 - k * 7, U - 12 - k * 4, 6);
  }
  ctx.fillStyle = COLORS.beacon;
  ctx.beginPath(); ctx.arc(cx, sy + 10, 6 + Math.sin(time * 4) * 1, 0, Math.PI * 2); ctx.fill();
}

function drawChalkCross(ctx, sx, sy, light) {
  ctx.strokeStyle = `rgba(236,230,214,${0.55 * light})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + 13, sy + 13); ctx.lineTo(sx + 27, sy + 27);
  ctx.moveTo(sx + 27, sy + 13); ctx.lineTo(sx + 13, sy + 27);
  ctx.stroke();
}

function drawPlayer(ctx, px, py, dive, time) {
  const cx = px + U / 2;
  const cy = py + U / 2;
  const [fx, fy] = dive.player.facing;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 9, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.player;
  ctx.strokeStyle = COLORS.playerDark;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,232,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 17.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#e7d7b8';
  ctx.beginPath(); ctx.arc(cx + fx * 4, cy + fy * 4, 5, 0, Math.PI * 2); ctx.fill();
  const lx = cx + fx * 15 + fy * 6;
  const ly = cy + fy * 15 - fx * 6;
  const lamp = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14);
  lamp.addColorStop(0, 'rgba(255,214,140,0.95)');
  lamp.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(lx, ly, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe3a6';
  ctx.beginPath(); ctx.arc(lx, ly, 3.2 + Math.sin(time * 9) * 0.4, 0, Math.PI * 2); ctx.fill();
}

function drawEffects(ctx, dive, cam, rect) {
  const { size } = dive.level;
  for (const e of dive.effects) {
    const age = (dive.coveTime - e.born) / (e.until - e.born);
    const x = rect.x + (e.cell % size) * U - cam.x + U / 2;
    const y = rect.y + Math.floor(e.cell / size) * U - cam.y + U / 2;
    if (e.kind === 'ripple' || e.kind === 'splash') {
      ctx.strokeStyle = `rgba(214,230,223,${1 - age})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 6 + age * (e.kind === 'splash' ? 26 : 18), 0, Math.PI * 2); ctx.stroke();
    } else if (e.kind === 'dust') {
      ctx.fillStyle = `rgba(185,173,151,${0.8 * (1 - age)})`;
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2;
        ctx.fillRect(x + Math.cos(a) * age * 26 - 2, y + Math.sin(a) * age * 26 - 2, 4, 4);
      }
    } else if (e.kind === 'plank') {
      ctx.strokeStyle = `rgba(240,181,69,${1 - age})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(x - U / 2 + 2, y - U / 2 + 2, U - 4, U - 4);
    } else if (e.kind === 'swept') {
      ctx.fillStyle = `rgba(38,98,104,${0.6 * (1 - age)})`;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    } else if (e.kind === 'beacon') {
      for (let k = 0; k < 3; k += 1) {
        const r = ((age * 2 + k / 3) % 1) * 220;
        ctx.strokeStyle = `rgba(240,181,69,${0.8 * (1 - r / 220)})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
}

/** Draws the whole play view into `rect`. `hover` is the cell under the mouse or -1. */
export function drawView(ctx, game, screenRect, hover = -1) {
  const dive = game.dive;
  const { level } = dive;
  const { size, grid } = level;
  const tide = tideAt(level.cove, dive.coveTime);
  const time = game.clock;
  const screenCam = cameraFor(dive, screenRect);
  const zoom = tileSize(level) / U;
  const cam = { x: screenCam.x / zoom, y: screenCam.y / zoom };
  const rect = { x: 0, y: 0, w: screenRect.w / zoom, h: screenRect.h / zoom };
  ctx.save();
  ctx.beginPath(); ctx.rect(screenRect.x, screenRect.y, screenRect.w, screenRect.h); ctx.clip();
  ctx.translate(screenRect.x, screenRect.y);
  ctx.scale(zoom, zoom);
  ctx.fillStyle = COLORS.void;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  // The cove's uncharted rock: a faint survey grid inside its bounds, so the dark has a shape.
  ctx.fillStyle = '#171b1d';
  ctx.fillRect(rect.x - cam.x, rect.y - cam.y, size * U, size * U);
  ctx.fillStyle = 'rgba(236,226,201,0.07)';
  for (let y = 1; y < size; y += 2) {
    for (let x = 1; x < size; x += 2) ctx.fillRect(rect.x + x * U - cam.x + U / 2 - 2, rect.y + y * U - cam.y + U / 2 - 2, 4, 4);
  }
  ctx.strokeStyle = 'rgba(236,226,201,0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(rect.x - cam.x - 6, rect.y - cam.y - 6, size * U + 12, size * U + 12);
  const x0 = Math.max(0, Math.floor(cam.x / U));
  const y0 = Math.max(0, Math.floor(cam.y / U));
  const x1 = Math.min(size - 1, Math.ceil((cam.x + rect.w) / U));
  const y1 = Math.min(size - 1, Math.ceil((cam.y + rect.h) / U));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const i = y * size + x;
      if (!dive.seen[i]) continue;
      const light = dive.visible[i] ? 1 : 0.7;
      const sx = rect.x + x * U - cam.x;
      const sy = rect.y + y * U - cam.y;
      if (grid[i] === FLOOR) {
        drawFloor(ctx, level, i, x, y, sx, sy, light);
        if (level.planks.has(i)) drawPlank(ctx, sx, sy);
        if (level.cairns.has(i)) drawCairn(ctx, sx, sy);
        if (level.deadEnds.has(i)) drawChalkCross(ctx, sx, sy, light);
        drawWater(ctx, level, i, x, y, sx, sy, tide, time, light);
        const item = level.items.get(i);
        if (item) drawItem(ctx, item, sx, sy, time);
        if (dive.visible[i]) drawAir(ctx, level, i, x, y, sx, sy, time);
      } else {
        drawWall(ctx, level, i, x, y, sx, sy, light);
      }
    }
  }
  const ex = level.exit % size;
  const ey = Math.floor(level.exit / size);
  // A beacon is a light: you see its glow across uncharted rock long before you see the steps.
  drawBeacon(ctx, rect.x + ex * U - cam.x, rect.y + ey * U - cam.y, time, dive.finishedAt !== null, dive.seen[level.exit]);

  if (dive.autoPath.length > 0) {
    ctx.fillStyle = 'rgba(236,230,214,0.8)';
    for (const c of dive.autoPath) {
      ctx.beginPath();
      ctx.arc(rect.x + (c % size) * U - cam.x + U / 2, rect.y + Math.floor(c / size) * U - cam.y + U / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (hover >= 0 && dive.seen[hover]) {
    ctx.strokeStyle = 'rgba(236,230,214,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + (hover % size) * U - cam.x + 1, rect.y + Math.floor(hover / size) * U - cam.y + 1, U - 2, U - 2);
  }

  const pos = playerDrawPos(dive);
  const px = rect.x + pos.x * U - cam.x;
  const py = rect.y + pos.y * U - cam.y;
  drawPlayer(ctx, px, py, dive, time);

  // The lantern: a warm pool where you stand, and everything past its reach sinks into the dark.
  const warm = ctx.createRadialGradient(px + U / 2, py + U / 2, U * 0.5, px + U / 2, py + U / 2, U * SIGHT);
  warm.addColorStop(0, 'rgba(255,196,110,0.22)');
  warm.addColorStop(1, 'rgba(255,196,110,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(px + U / 2 - U * SIGHT, py + U / 2 - U * SIGHT, U * SIGHT * 2, U * SIGHT * 2);
  const lcx = px + U / 2;
  const lcy = py + U / 2;
  const dark = ctx.createRadialGradient(lcx, lcy, U * 2.5, lcx, lcy, U * (SIGHT + 3));
  dark.addColorStop(0, 'rgba(10,12,14,0)');
  dark.addColorStop(1, 'rgba(10,12,14,0.32)');
  ctx.fillStyle = dark;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  drawEffects(ctx, dive, cam, rect);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawBeaconPointer(ctx, dive, screenRect, screenCam);
  drawNotes(ctx, dive, screenRect);
  ctx.restore();
}

/** When the beacon is off screen, an amber marker at the view's edge points the way to it. */
function drawBeaconPointer(ctx, dive, rect, cam) {
  const { level } = dive;
  const tile = tileSize(level);
  const bx = rect.x + (level.exit % level.size) * tile - cam.x + tile / 2;
  const by = rect.y + Math.floor(level.exit / level.size) * tile - cam.y + tile / 2;
  const margin = 34;
  if (bx > rect.x + margin && bx < rect.x + rect.w - margin && by > rect.y + margin && by < rect.y + rect.h - margin) return;
  const pos = playerDrawPos(dive);
  const px = rect.x + pos.x * tile - cam.x + tile / 2;
  const py = rect.y + pos.y * tile - cam.y + tile / 2;
  const angle = Math.atan2(by - py, bx - px);
  const halfW = rect.w / 2 - margin;
  const halfH = rect.h / 2 - margin;
  const scale = Math.min(halfW / Math.abs(Math.cos(angle) || 1e-6), halfH / Math.abs(Math.sin(angle) || 1e-6));
  const mx = rect.x + rect.w / 2 + Math.cos(angle) * scale;
  const my = rect.y + rect.h / 2 + Math.sin(angle) * scale;
  ctx.save();
  ctx.translate(mx, my);
  ctx.fillStyle = 'rgba(16,19,21,0.75)';
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLORS.beacon;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.beacon;
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(2, -8); ctx.lineTo(2, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  const steps = level.distToExit[dive.player.y * level.size + dive.player.x];
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.beacon;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = steps >= 0 ? `BEACON · ${steps} cells` : 'BEACON';
  const ly = my + (my > rect.y + rect.h / 2 ? -32 : 32);
  const lx = Math.max(rect.x + 60, Math.min(rect.x + rect.w - 60, mx));
  ctx.fillText(label, lx, ly);
  ctx.textAlign = 'left';
}

/** The latest notes as paper strips along the bottom of the view. */
function drawNotes(ctx, dive, rect) {
  ctx.font = `600 19px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  let y = rect.y + rect.h - 30;
  for (let k = dive.notes.length - 1; k >= 0; k -= 1) {
    const n = dive.notes[k];
    const w = ctx.measureText(n.text).width + 36;
    const x = rect.x + (rect.w - w) / 2;
    ctx.fillStyle = 'rgba(236,226,201,0.96)';
    ctx.fillRect(x, y - 19, w, 38);
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(x, y - 19, 4, 38);
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(n.text, x + 20, y + 1);
    y -= 46;
  }
}
