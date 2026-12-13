// The screens around play: the title with the five coves laid out, each cove's briefing, the card
// when a beacon is lit, the final tally of the run, and pause.
import { SCREEN, LAYOUT, COLORS, COVES, FONT_SERIF, FONT_SANS, FONT_MONO } from './config.js';
import { formatTime, runTotals, runTitle } from './run.js';
import { chartedShare } from './sight.js';
import { drawMiniChart } from './chart.js';

function text(ctx, s, x, y, font, color = COLORS.ink, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

/** A sheet of chart paper with a ruled double border and a red margin line. */
function sheet(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,10,12,0.45)';
  ctx.fillRect(x + 8, y + 10, w, h);
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.lineWidth = 0.75;
  ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);
  ctx.fillStyle = COLORS.red;
  ctx.fillRect(x + 26, y + 26, 4, h - 52);
}

function sentence(ctx, s, x, y, maxWidth, lineHeight, font, color) {
  ctx.font = font;
  const words = s.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, yy, font, color);
      line = w;
      yy += lineHeight;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, font, color);
  return yy + lineHeight;
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = COLORS.void;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  // A strip of sea and rock so the title sits on the cove, not on nothing.
  for (let k = 0; k < 18; k += 1) {
    const y = 560 + k * 10;
    ctx.fillStyle = `rgba(38,98,104,${0.08 + k * 0.03})`;
    ctx.fillRect(0, y, 650, 10);
  }
  ctx.strokeStyle = 'rgba(214,230,223,0.35)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 5; k += 1) {
    const y = 590 + k * 24;
    const off = (game.clock * 30 + k * 60) % 120;
    ctx.beginPath();
    for (let x = -120 + off; x < 640; x += 120) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 30, y - 8, x + 60, y); }
    ctx.stroke();
  }
  text(ctx, 'EBBWAY', 64, 150, `600 104px ${FONT_SERIF}`, '#efe5cc');
  text(ctx, 'A tide maze in five sea caves', 68, 196, `italic 28px ${FONT_SERIF}`, '#c9bfa5');
  const rules = [
    'The sea rises and falls on a clock. Low rock floods first.',
    'Your chart inks itself in as your lantern shows the cave.',
    'Caught by deep water, the sea sweeps you to a cairn: +10 s.',
    'Break cracked walls with a pick. Lift a floor with a plank.',
    'Reach the beacon. Every second and every step is counted.',
  ];
  rules.forEach((r, k) => {
    text(ctx, String(k + 1), 68, 262 + k * 40, `700 20px ${FONT_MONO}`, COLORS.beacon);
    text(ctx, r, 100, 262 + k * 40, `500 20px ${FONT_SANS}`, '#e2d9c2');
  });
  text(ctx, 'WASD/arrows walk · click to walk there · Q pick · E plank · R retry', 68, 484, `500 15px ${FONT_SANS}`, '#a79f8b');
  const blink = 0.6 + 0.4 * Math.sin(game.clock * 3);
  text(ctx, 'Press Enter or click to set out', 68, 536, `700 24px ${FONT_SANS}`, `rgba(240,181,69,${blink})`);

  // The coves, and what makes each harder than the last.
  const x = 650;
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(x, 0, SCREEN.width - x, SCREEN.height);
  ctx.fillStyle = COLORS.paperDark;
  ctx.fillRect(x, 0, 4, SCREEN.height);
  text(ctx, 'The five coves', x + 40, 86, `italic 600 36px ${FONT_SERIF}`);
  const cols = [x + 40, x + 80, x + 290, x + 375, x + 470];
  ['#', 'COVE', 'ROCK', 'TURNS', 'HIGH WATER'].forEach((h, k) => text(ctx, h, cols[k], 132, `700 13px ${FONT_SANS}`, COLORS.inkSoft));
  COVES.forEach((c, k) => {
    const y = 176 + k * 76;
    ctx.fillStyle = 'rgba(46,59,70,0.15)';
    ctx.fillRect(x + 40, y - 42, SCREEN.width - x - 80, 1);
    text(ctx, String(k + 1), cols[0], y, `700 24px ${FONT_MONO}`, COLORS.red);
    text(ctx, c.name, cols[1], y, `italic 600 24px ${FONT_SERIF}`);
    text(ctx, `${c.size}×${c.size}`, cols[2], y, `600 19px ${FONT_MONO}`);
    text(ctx, `${c.period / 2} s`, cols[3], y, `600 19px ${FONT_MONO}`);
    text(ctx, c.high.toFixed(1), cols[4], y, `600 19px ${FONT_MONO}`);
    const best = game.best[c.name];
    text(ctx, best ? `best ${formatTime(best)}` : c.why.split('.')[0], cols[1], y + 24, `500 14px ${FONT_SANS}`, COLORS.inkSoft);
    // A bar for how high the tide climbs in this cove.
    ctx.fillStyle = '#3f7c8c';
    ctx.fillRect(cols[4] + 46, y - 14, c.high * 12, 12);
  });
  text(ctx, game.best.run ? `Best full run ${formatTime(game.best.run)}` : 'Coves get bigger, tides quicker and higher.', x + 40, 590, `600 18px ${FONT_SANS}`);
  text(ctx, `Seed ${game.seed}`, x + 40, 620, `500 14px ${FONT_MONO}`, COLORS.inkSoft);
}

/** The briefing before a cove: what is different here and what you carry in. */
export function drawBrief(ctx, game) {
  const dive = game.dive;
  const { cove, index, par, size } = dive.level;
  const { view } = LAYOUT;
  const w = 600;
  const h = 330;
  const x = view.x + (view.w - w) / 2;
  const y = 160;
  sheet(ctx, x, y, w, h);
  text(ctx, `COVE ${index + 1} OF ${COVES.length}`, x + 50, y + 62, `700 14px ${FONT_SANS}`, COLORS.inkSoft);
  text(ctx, cove.name, x + 50, y + 108, `italic 600 44px ${FONT_SERIF}`);
  const after = sentence(ctx, cove.why, x + 50, y + 148, w - 100, 26, `500 19px ${FONT_SANS}`, COLORS.ink);
  const facts = [
    [`${size}×${size}`, 'rock'],
    [`${cove.period / 2} s`, 'tide turns'],
    [cove.high.toFixed(1), 'high water'],
    [formatTime(par), 'par'],
  ];
  facts.forEach(([v, l], k) => {
    text(ctx, v, x + 50 + k * 130, after + 22, `600 26px ${FONT_MONO}`);
    text(ctx, l, x + 50 + k * 130, after + 44, `600 13px ${FONT_SANS}`, COLORS.inkSoft);
  });
  text(ctx, `You carry ${cove.pick} pick and ${cove.plank} plank${cove.plank === 1 ? '' : 's'}.  Enter or click to set out.`, x + 50, y + h - 34, `700 17px ${FONT_SANS}`, COLORS.red);
}

/** The card once a beacon burns: this cove's time against par and its counts. */
export function drawClear(ctx, game) {
  const split = game.run.splits[game.run.splits.length - 1];
  const dive = game.dive;
  const { view } = LAYOUT;
  const w = 620;
  const h = 360;
  const x = view.x + (view.w - w) / 2;
  const y = 150;
  sheet(ctx, x, y, w, h);
  text(ctx, 'BEACON LIT', x + 50, y + 62, `700 14px ${FONT_SANS}`, COLORS.red);
  text(ctx, split.name, x + 50, y + 108, `italic 600 42px ${FONT_SERIF}`);
  const diff = split.time - split.par;
  text(ctx, formatTime(split.time), x + 50, y + 178, `600 54px ${FONT_MONO}`);
  text(ctx, `${diff <= 0 ? '−' : '+'}${formatTime(Math.abs(diff))} ${diff <= 0 ? 'under' : 'over'} par ${formatTime(split.par)}`, x + 50, y + 208, `600 18px ${FONT_SANS}`, diff <= 0 ? '#2f6a4a' : COLORS.red);
  const facts = [[split.steps, 'steps'], [split.swept, 'swept'], [split.tools, 'tools used'], [`${Math.round(chartedShare(dive) * 100)}%`, 'charted']];
  facts.forEach(([v, l], k) => {
    text(ctx, String(v), x + 50 + k * 128, y + 262, `600 28px ${FONT_MONO}`);
    text(ctx, l, x + 50 + k * 128, y + 284, `600 13px ${FONT_SANS}`, COLORS.inkSoft);
  });
  const next = game.run.coveIndex + 1 < COVES.length ? `Enter: on to ${COVES[game.run.coveIndex + 1].name}` : 'Enter: the tally of the run';
  text(ctx, next, x + 50, y + h - 34, `700 17px ${FONT_SANS}`, COLORS.ink);
}

/** The end of a run: the five charts as you left them, every cove's split, the totals, a title. */
export function drawFinal(ctx, game) {
  ctx.fillStyle = COLORS.void;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  const x = 90;
  const y = 30;
  const w = SCREEN.width - 180;
  const h = SCREEN.height - 60;
  sheet(ctx, x, y, w, h);
  const t = runTotals(game.run);
  text(ctx, 'ALL FIVE BEACONS LIT', x + 56, y + 62, `700 15px ${FONT_SANS}`, COLORS.red);
  text(ctx, runTitle(game.run), x + 56, y + 114, `italic 600 50px ${FONT_SERIF}`);
  text(ctx, formatTime(t.time), x + w - 56, y + 110, `600 50px ${FONT_MONO}`, COLORS.ink, 'right');
  text(ctx, `par ${formatTime(t.par)}  ·  ${t.steps} steps  ·  swept ${t.swept}`, x + w - 56, y + 138, `600 16px ${FONT_SANS}`, COLORS.inkSoft, 'right');

  // The five charts, as far as each was inked when its beacon was lit.
  const mini = 150;
  const gap = (w - 112 - mini * 5) / 4;
  game.run.splits.forEach((s, k) => {
    const mx = x + 56 + k * (mini + gap);
    drawMiniChart(ctx, s.chart, mx, y + 170, mini);
  });

  const cols = [x + 56, x + 360, x + 500, x + 630, x + 750, x + 870];
  const top = y + 372;
  ['COVE', 'TIME', 'PAR', 'STEPS', 'SWEPT', 'TOOLS'].forEach((c, k) => text(ctx, c, cols[k], top, `700 13px ${FONT_SANS}`, COLORS.inkSoft));
  game.run.splits.forEach((s, k) => {
    const yy = top + 32 + k * 30;
    const best = game.improved.includes(s.name);
    text(ctx, `${k + 1}  ${s.name}`, cols[0], yy, `italic 600 20px ${FONT_SERIF}`);
    text(ctx, formatTime(s.time) + (best ? ' ★' : ''), cols[1], yy, `600 18px ${FONT_MONO}`, s.time <= s.par ? '#2f6a4a' : COLORS.red);
    text(ctx, formatTime(s.par), cols[2], yy, `600 18px ${FONT_MONO}`, COLORS.inkSoft);
    text(ctx, String(s.steps), cols[3], yy, `600 18px ${FONT_MONO}`);
    text(ctx, String(s.swept), cols[4], yy, `600 18px ${FONT_MONO}`, s.swept > 0 ? COLORS.red : COLORS.ink);
    text(ctx, String(s.tools), cols[5], yy, `600 18px ${FONT_MONO}`);
  });
  const best = game.best.run ? `Best run ${formatTime(game.best.run)}${game.improved.includes('run') ? ': this one ★' : ''}` : '';
  text(ctx, best, cols[0], y + h - 36, `600 16px ${FONT_SANS}`, COLORS.inkSoft);
  text(ctx, 'Enter: a new run on fresh rock', x + w - 56, y + h - 36, `700 17px ${FONT_SANS}`, COLORS.red, 'right');
}

export function drawPause(ctx) {
  const { view } = LAYOUT;
  ctx.fillStyle = 'rgba(10,12,14,0.55)';
  ctx.fillRect(view.x, view.y, view.w, view.h);
  sheet(ctx, view.x + 210, 250, 400, 170);
  text(ctx, 'Paused', view.x + 260, 318, `italic 600 40px ${FONT_SERIF}`);
  text(ctx, 'The tide waits for you. Esc to go on, R to retry.', view.x + 260, 360, `500 15px ${FONT_SANS}`, COLORS.inkSoft);
}
