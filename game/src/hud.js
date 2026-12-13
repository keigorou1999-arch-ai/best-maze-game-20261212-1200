// The paper panel beside the view: cove name, the run's clock and counts, the tide gauge against
// your footing, the chart, and the tools in hand.
import { LAYOUT, COLORS, COVES, FONT_SERIF, FONT_SANS, FONT_MONO, HEIGHT_MAX } from './config.js';
import { tideAt, tideRising, secondsToTurn } from './tide.js';
import { floorHeight } from './terrain.js';
import { formatTime } from './run.js';
import { chartedShare } from './sight.js';
import { drawChart } from './chart.js';
import { playerCell } from './dive.js';

function label(ctx, text, x, y, align = 'left') {
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.inkSoft;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text.split('').join(' '), x, y);
}

function stat(ctx, name, value, x, y, color = COLORS.ink) {
  label(ctx, name, x, y);
  ctx.font = `600 30px ${FONT_MONO}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(value, x, y + 33);
}

/** The tide gauge: sea level 0 to 9, the high-water line, and where your feet are. */
function drawGauge(ctx, dive, x, y, w) {
  const { level } = dive;
  const { cove } = level;
  const tide = tideAt(cove, dive.coveTime);
  const rising = tideRising(cove, dive.coveTime);
  const footing = floorHeight(level, playerCell(dive));
  const turn = Math.ceil(secondsToTurn(cove, dive.coveTime));
  label(ctx, 'TIDE', x, y);
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'left';
  ctx.fillText(`${tide.toFixed(1)}  ${rising ? '▲ flooding' : '▼ ebbing'}  ·  turns in ${turn} s`, x + 46, y);
  const by = y + 12;
  const bh = 20;
  const sx = (v) => x + (v / HEIGHT_MAX) * w;
  ctx.fillStyle = '#f3ead4';
  ctx.fillRect(x, by, w, bh);
  ctx.fillStyle = rising ? '#3f7c8c' : '#5f97a3';
  ctx.fillRect(x, by, sx(tide) - x, bh);
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, by, w, bh);
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  for (let v = 0; v <= HEIGHT_MAX; v += 1) {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(sx(v) - 0.5, by + bh, 1, 4);
    ctx.fillText(String(v), sx(v), by + bh + 15);
  }
  ctx.strokeStyle = COLORS.red;
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(sx(cove.high), by - 4); ctx.lineTo(sx(cove.high), by + bh + 4); ctx.stroke();
  ctx.setLineDash([]);
  // Your footing: the water may reach one unit above it before the sea takes you.
  const fx = sx(footing);
  ctx.fillStyle = COLORS.player;
  ctx.strokeStyle = COLORS.playerDark;
  ctx.beginPath(); ctx.moveTo(fx, by + 3); ctx.lineTo(fx - 7, by - 9); ctx.lineTo(fx + 7, by - 9); ctx.closePath(); ctx.fill(); ctx.stroke();
}

function drawTools(ctx, dive, x, y) {
  const boxes = [
    { key: 'Q', name: 'Pick', count: dive.tools.pick, hint: 'breaks a cracked wall' },
    { key: 'E', name: 'Plank', count: dive.tools.plank, hint: `lifts a floor +3` },
  ];
  boxes.forEach((b, k) => {
    const bx = x + k * 212;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, y, 200, 52);
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(bx, y, 30, 52);
    ctx.fillStyle = COLORS.paper;
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.key, bx + 15, y + 26);
    ctx.textAlign = 'left';
    ctx.fillStyle = b.count > 0 ? COLORS.ink : COLORS.inkSoft;
    ctx.font = `700 19px ${FONT_SANS}`;
    ctx.fillText(`${b.name}  ×${b.count}`, bx + 42, y + 18);
    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.inkSoft;
    ctx.fillText(b.hint, bx + 42, y + 38);
  });
  ctx.textBaseline = 'alphabetic';
}

/** Draws the whole panel. */
export function drawHud(ctx, game, hover = -1) {
  const { panel, chart } = LAYOUT;
  const dive = game.dive;
  const { level } = dive;
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  ctx.fillStyle = COLORS.paperDark;
  ctx.fillRect(panel.x, panel.y, 4, panel.h);
  const x = panel.x + 20;
  label(ctx, 'EBBWAY · A TIDE MAZE', x, 30);
  label(ctx, `COVE ${level.index + 1} OF ${COVES.length}`, panel.x + panel.w - 20, 30, 'right');
  ctx.font = `italic 600 31px ${FONT_SERIF}`;
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'left';
  ctx.fillText(level.cove.name, x, 66);
  ctx.font = `600 14px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.inkSoft;
  ctx.textAlign = 'right';
  ctx.fillText(`charted ${Math.round(chartedShare(dive) * 100)}%`, panel.x + panel.w - 20, 66);

  const over = dive.coveTime > level.par;
  stat(ctx, 'TIME', formatTime(dive.coveTime), x, 96, over ? COLORS.red : COLORS.ink);
  stat(ctx, 'PAR', formatTime(level.par), x + 142, 96, COLORS.inkSoft);
  stat(ctx, 'STEPS', String(dive.steps), x + 270, 96);
  stat(ctx, 'SWEPT', String(dive.swept), x + 362, 96, dive.swept > 0 ? COLORS.red : COLORS.ink);

  drawGauge(ctx, dive, x, 162, panel.w - 40);
  drawChart(ctx, game, chart, hover);
  drawTools(ctx, dive, x, 648);
}

/** A small paper label near the mouse naming a charted cell's height and when it floods. */
export function drawCellTip(ctx, game, cell, mx, my) {
  const dive = game.dive;
  if (!dive || cell < 0 || !dive.seen[cell]) return;
  const { level } = dive;
  let text;
  if (level.grid[cell] === 1) {
    const h = floorHeight(level, cell);
    text = h >= level.cove.high + 1 ? `height ${h.toFixed(1)} · never floods here` : `height ${h.toFixed(1)} · too deep at tide ${(h + 1).toFixed(1)}`;
  } else if (level.grid[cell] === 2) text = 'cracked wall · a pick opens it';
  else text = 'basalt';
  ctx.font = `600 15px ${FONT_SANS}`;
  const w = ctx.measureText(text).width + 20;
  const x = Math.min(mx + 16, 1280 - w - 6);
  const y = Math.max(my - 34, 6);
  ctx.fillStyle = '#f7f0dd';
  ctx.fillRect(x, y, w, 28);
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 28);
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 10, y + 15);
  ctx.textBaseline = 'alphabetic';
}
