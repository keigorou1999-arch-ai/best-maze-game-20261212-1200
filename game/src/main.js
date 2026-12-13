// Boot and frame loop: sizes the canvas, routes keyboard and mouse to the game, runs the rules at
// a fixed 120 Hz, draws the right screen, and plays the frame's sounds. ?shot=<name> shows one of
// the screenshot scenes from shots.js instead of a live game.
import { SCREEN, LAYOUT } from './config.js';
import {
  createGame, update, advance, move, pick, plank, walkTo, restartCove, togglePause,
  SCREEN_TITLE, SCREEN_BRIEF, SCREEN_PLAY, SCREEN_CLEAR, SCREEN_FINAL, SCREEN_PAUSE,
} from './game.js';
import { drawView, cameraFor, tileSize } from './view.js';
import { drawHud, drawCellTip } from './hud.js';
import { chartCellAt } from './chart.js';
import { drawTitle, drawBrief, drawClear, drawFinal, drawPause } from './screens.js';
import { bindInput } from './input.js';
import { unlockAudio, playEvents, toggleMute, setSurf } from './audio.js';
import { CRACK } from './mazeGen.js';
import { tideAt } from './tide.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = SCREEN.width;
canvas.height = SCREEN.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e6) + 1;
const game = shot ? buildShot(shot, seed) : createGame(seed);
globalThis.__ebbway = game;

const mouse = { x: -1, y: -1 };

function inRect(r, x, y) {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

/** The maze cell under a canvas point, in the view or on the chart, or -1. */
function cellAt(x, y) {
  const dive = game.dive;
  if (!dive || (game.screen !== SCREEN_PLAY && game.screen !== SCREEN_PAUSE)) return -1;
  const { level } = dive;
  if (inRect(LAYOUT.view, x, y)) {
    const cam = cameraFor(dive, LAYOUT.view);
    const tile = tileSize(level);
    const cx = Math.floor((x - LAYOUT.view.x + cam.x) / tile);
    const cy = Math.floor((y - LAYOUT.view.y + cam.y) / tile);
    if (cx < 0 || cy < 0 || cx >= level.size || cy >= level.size) return -1;
    return cy * level.size + cx;
  }
  if (inRect(LAYOUT.chart, x, y)) return chartCellAt(level, LAYOUT.chart, x, y);
  return -1;
}

function isNextToPlayer(cell) {
  const { level, player } = game.dive;
  const x = cell % level.size;
  const y = (cell - x) / level.size;
  return Math.abs(x - player.x) + Math.abs(y - player.y) <= 1;
}

const heldDirection = shot ? () => null : bindInput(canvas, {
  action(name) {
    unlockAudio();
    if (name === 'advance') {
      if (game.screen !== SCREEN_PLAY) advance(game);
    } else if (name === 'pick') pick(game);
    else if (name === 'plank') plank(game);
    else if (name === 'restart') {
      if (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSE) restartCove(game);
    } else if (name === 'pause') togglePause(game);
    else if (name === 'mute') toggleMute();
  },
  move(dx, dy) {
    unlockAudio();
    if (game.screen === SCREEN_BRIEF) advance(game);
    move(game, dx, dy);
  },
  click(x, y, button) {
    unlockAudio();
    if (game.screen !== SCREEN_PLAY) {
      if (button === 0) advance(game);
      return;
    }
    const cell = cellAt(x, y);
    if (cell < 0) return;
    const { level } = game.dive;
    if (button === 2) {
      if (isNextToPlayer(cell)) plank(game, cell);
      return;
    }
    if (level.grid[cell] === CRACK && isNextToPlayer(cell)) pick(game, cell);
    else walkTo(game, cell);
  },
  hover(x, y) {
    mouse.x = x;
    mouse.y = y;
  },
});

function render() {
  ctx.textAlign = 'left';
  if (game.screen === SCREEN_TITLE) return drawTitle(ctx, game);
  if (game.screen === SCREEN_FINAL) return drawFinal(ctx, game);
  const hover = cellAt(mouse.x, mouse.y);
  drawView(ctx, game, LAYOUT.view, hover);
  drawHud(ctx, game, hover);
  if (game.screen === SCREEN_BRIEF) drawBrief(ctx, game);
  else if (game.screen === SCREEN_CLEAR) drawClear(ctx, game);
  else if (game.screen === SCREEN_PAUSE) drawPause(ctx);
  else drawCellTip(ctx, game, hover, mouse.x, mouse.y);
}

function announce() {
  const dive = game.dive;
  const text = game.screen === SCREEN_PLAY && dive ? (dive.notes[dive.notes.length - 1]?.text ?? '') : game.screen;
  if (status.textContent !== text) status.textContent = text;
}

const STEP = 1 / 120;
let last = performance.now();
let pending = 0;
function frame(now) {
  pending = Math.min(0.25, pending + (now - last) / 1000);
  last = now;
  if (!shot) {
    while (pending >= STEP) {
      update(game, STEP, heldDirection());
      pending -= STEP;
    }
    if (game.dive) {
      const { cove } = game.dive.level;
      setSurf((tideAt(cove, game.dive.coveTime) - cove.low) / (cove.high - cove.low));
      playEvents(game.dive.events);
    }
  }
  render();
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
render();
document.documentElement.dataset.ready = '1';
