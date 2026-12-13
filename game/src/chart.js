// The surveyor's chart: blank paper that inks itself in as the lantern shows rock. Floor is tinted
// by height (the low, pale-green rock floods first), the sea is laid over it as it stands now,
// deep water is hatched, and your trail runs in red to the beacon marked from the start.
import { CHART_TINTS, COLORS, FONT_SANS, DEEP } from './config.js';
import { FLOOR, CRACK } from './mazeGen.js';
import { tideAt } from './tide.js';
import { floorHeight } from './terrain.js';

/** Seconds the chart takes to ink the whole cove after the beacon is reached. */
const REVEAL_SECONDS = 1.3;

/** Grid geometry of the chart in a rect: cell size and top-left. */
export function chartGeometry(level, rect) {
  const cs = Math.floor(380 / level.size);
  const span = cs * level.size;
  return { cs, ox: rect.x + Math.floor((rect.w - span) / 2), oy: rect.y + 4, span };
}

/** The cell under a screen point on the chart, or -1. */
export function chartCellAt(level, rect, px, py) {
  const { cs, ox, oy, span } = chartGeometry(level, rect);
  if (px < ox || py < oy || px >= ox + span || py >= oy + span) return -1;
  return Math.floor((py - oy) / cs) * level.size + Math.floor((px - ox) / cs);
}

/** True when a cell is on the chart: seen, or swept in by the closing reveal. */
function charted(dive, i) {
  if (dive.seen[i]) return true;
  if (dive.finishedAt === null) return false;
  const { size, exit } = dive.level;
  const reach = (dive.coveTime - dive.finishedAt) / REVEAL_SECONDS;
  const d = Math.abs((i % size) - (exit % size)) + Math.abs(Math.floor(i / size) - Math.floor(exit / size));
  return d / (size * 2) < reach;
}

export function drawChart(ctx, game, rect, hover = -1) {
  const dive = game.dive;
  const { level } = dive;
  const { size, grid } = level;
  const tide = tideAt(level.cove, dive.coveTime);
  const { cs, ox, oy, span } = chartGeometry(level, rect);

  ctx.fillStyle = '#f3ead4';
  ctx.fillRect(ox - 8, oy - 8, span + 16, span + 16);
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(ox - 8, oy - 8, span + 16, span + 16);
  ctx.lineWidth = 0.75;
  ctx.strokeRect(ox - 4, oy - 4, span + 8, span + 8);

  ctx.fillStyle = 'rgba(46,59,70,0.13)';
  for (let y = 1; y < size; y += 2) for (let x = 1; x < size; x += 2) ctx.fillRect(ox + x * cs + cs / 2 - 1, oy + y * cs + cs / 2 - 1, 2, 2);

  for (let i = 0; i < grid.length; i += 1) {
    if (!charted(dive, i)) continue;
    const x = (i % size) * cs + ox;
    const y = Math.floor(i / size) * cs + oy;
    if (grid[i] === FLOOR) {
      const h = floorHeight(level, i);
      ctx.fillStyle = CHART_TINTS[Math.min(9, Math.floor(h))];
      ctx.fillRect(x, y, cs, cs);
      if (level.stillAir[i] && dive.seen[i]) {
        // A branch you've seen that goes nowhere: washed grey, so the chart steers you off it.
        ctx.fillStyle = 'rgba(120,124,118,0.35)';
        ctx.fillRect(x, y, cs, cs);
      }
      const depth = tide - h;
      if (depth > 0) {
        ctx.fillStyle = `rgba(52,112,128,${0.35 + Math.min(0.4, depth * 0.2)})`;
        ctx.fillRect(x, y, cs, cs);
        if (depth >= DEEP) {
          ctx.strokeStyle = 'rgba(25,60,72,0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y);
          ctx.stroke();
        }
      }
    } else {
      ctx.fillStyle = grid[i] === CRACK ? '#7d7f78' : '#3a4650';
      ctx.fillRect(x, y, cs, cs);
    }
  }

  // Symbols: cairns, dead ends, finds, planks.
  ctx.lineWidth = 1.5;
  for (let i = 0; i < grid.length; i += 1) {
    if (!dive.seen[i]) continue;
    const cx = (i % size) * cs + ox + cs / 2;
    const cy = Math.floor(i / size) * cs + oy + cs / 2;
    const r = cs * 0.36;
    if (level.cairns.has(i)) {
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy + r * 0.8); ctx.lineTo(cx - r, cy + r * 0.8); ctx.closePath(); ctx.fill();
    } else if (level.items.has(i)) {
      ctx.fillStyle = COLORS.wood;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); ctx.fill();
    } else if (level.deadEnds.has(i)) {
      ctx.strokeStyle = COLORS.red;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.7, cy - r * 0.7); ctx.lineTo(cx + r * 0.7, cy + r * 0.7); ctx.moveTo(cx + r * 0.7, cy - r * 0.7); ctx.lineTo(cx - r * 0.7, cy + r * 0.7); ctx.stroke();
    }
    if (level.planks.has(i)) {
      ctx.fillStyle = COLORS.wood;
      ctx.fillRect(cx - r, cy - 1.5, r * 2, 3);
    }
  }

  // The trail, broken wherever the sea carried you off.
  ctx.strokeStyle = COLORS.red;
  ctx.lineWidth = Math.max(1.5, cs * 0.18);
  ctx.setLineDash([cs * 0.45, cs * 0.3]);
  ctx.beginPath();
  let pen = false;
  for (const c of dive.trail) {
    if (c < 0) { pen = false; continue; }
    const cx = (c % size) * cs + ox + cs / 2;
    const cy = Math.floor(c / size) * cs + oy + cs / 2;
    if (pen) ctx.lineTo(cx, cy); else ctx.moveTo(cx, cy);
    pen = true;
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // The beacon, marked before you ever see it.
  const bx = (level.exit % size) * cs + ox + cs / 2;
  const by = Math.floor(level.exit / size) * cs + oy + cs / 2;
  ctx.fillStyle = COLORS.beacon;
  ctx.strokeStyle = COLORS.red;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = 0; k < 10; k += 1) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 === 0 ? cs * 0.95 : cs * 0.42;
    ctx.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();

  const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5);
  const px = dive.player.x * cs + ox + cs / 2;
  const py = dive.player.y * cs + oy + cs / 2;
  ctx.strokeStyle = `rgba(169,61,43,${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, cs * (0.9 + pulse * 0.4), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COLORS.player;
  ctx.strokeStyle = '#fff8e8';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.5, cs * 0.42), 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  if (hover >= 0) {
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect((hover % size) * cs + ox - 1, Math.floor(hover / size) * cs + oy - 1, cs + 2, cs + 2);
  }

  drawLegend(ctx, ox, oy + span + 16, span);
}

/** The tint key under the chart: which heights flood first. */
function drawLegend(ctx, x, y, w) {
  const keyW = Math.min(200, w * 0.5);
  const step = keyW / CHART_TINTS.length;
  CHART_TINTS.forEach((tint, k) => {
    ctx.fillStyle = tint;
    ctx.fillRect(x + k * step, y, step, 10);
  });
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, keyW, 10);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('floods first  0 → 9  stays dry', x + keyW + 10, y + 5);
}

/** A finished cove's chart in miniature for the run's tally: what you charted, your trail, the beacon. */
export function drawMiniChart(ctx, chart, x, y, w) {
  const { level, seen, trail } = chart;
  const { size, grid } = level;
  const cs = w / size;
  ctx.fillStyle = '#f3ead4';
  ctx.fillRect(x, y, w, w);
  for (let i = 0; i < grid.length; i += 1) {
    if (!seen[i]) continue;
    const cx = x + (i % size) * cs;
    const cy = y + Math.floor(i / size) * cs;
    ctx.fillStyle = grid[i] === FLOOR ? CHART_TINTS[Math.min(9, Math.floor(floorHeight(level, i)))] : '#3a4650';
    ctx.fillRect(cx, cy, cs + 0.4, cs + 0.4);
  }
  ctx.strokeStyle = COLORS.red;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let pen = false;
  for (const c of trail) {
    if (c < 0) { pen = false; continue; }
    const px = x + (c % size) * cs + cs / 2;
    const py = y + Math.floor(c / size) * cs + cs / 2;
    if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    pen = true;
  }
  ctx.stroke();
  ctx.fillStyle = COLORS.beacon;
  ctx.strokeStyle = COLORS.red;
  ctx.beginPath();
  ctx.arc(x + (level.exit % size) * cs + cs / 2, y + Math.floor(level.exit / size) * cs + cs / 2, Math.max(3, cs * 0.7), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 3, y - 3, w + 6, w + 6);
}
