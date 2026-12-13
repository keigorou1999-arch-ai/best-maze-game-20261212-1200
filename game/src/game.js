// The screens of a run and the moves between them: title, cove briefing, play, cove cleared,
// final tally. Each frame update() advances the clock, the player and the tide.
import { COVES } from './config.js';
import { buildCove } from './level.js';
import { createDive, note } from './dive.js';
import { updatePlayer, checkTide, step } from './player.js';
import { usePick, layPlank } from './tools.js';
import { createRun, recordSplit, saveBest, loadBest } from './run.js';
import { tideAt, isWadeable, secondsToTurn, tideRising } from './tide.js';
import { bfs, pathTo } from './pathfind.js';
import { FLOOR } from './mazeGen.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_BRIEF = 'brief';
export const SCREEN_PLAY = 'play';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_FINAL = 'final';
export const SCREEN_PAUSE = 'pause';

/** Seconds the beacon burns before the cleared card comes up. */
const FINISH_HOLD = 1.6;

export function createGame(seed) {
  return { screen: SCREEN_TITLE, seed, run: createRun(seed), dive: null, clock: 0, best: loadBest(), improved: [] };
}

/** Builds cove `index` and shows its briefing. */
export function openCove(game, index) {
  game.run.coveIndex = index;
  game.dive = createDive(buildCove(index, game.seed));
  game.screen = SCREEN_BRIEF;
}

/** A fresh run from cove 1. */
export function newRun(game) {
  game.run = createRun(game.seed);
  game.improved = [];
  openCove(game, 0);
}

/** Enter, Space or a click: whatever moves the run forward from the current screen. */
export function advance(game) {
  if (game.screen === SCREEN_TITLE) newRun(game);
  else if (game.screen === SCREEN_BRIEF) game.screen = SCREEN_PLAY;
  else if (game.screen === SCREEN_PAUSE) game.screen = SCREEN_PLAY;
  else if (game.screen === SCREEN_CLEAR) {
    if (game.run.coveIndex + 1 < COVES.length) openCove(game, game.run.coveIndex + 1);
    else {
      game.improved = saveBest(game.run);
      game.best = loadBest();
      game.screen = SCREEN_FINAL;
    }
  } else if (game.screen === SCREEN_FINAL) {
    game.seed = (game.seed * 48271 + 11) % 2147483647;
    newRun(game);
  }
}

/** Starts the current cove again from its first second, same rock. */
export function restartCove(game) {
  if (!game.dive) return;
  openCove(game, game.run.coveIndex);
  game.screen = SCREEN_PLAY;
}

export function togglePause(game) {
  if (game.screen === SCREEN_PLAY) game.screen = SCREEN_PAUSE;
  else if (game.screen === SCREEN_PAUSE) game.screen = SCREEN_PLAY;
}

/** Keyboard move. */
export function move(game, dx, dy) {
  if (game.screen === SCREEN_PLAY) step(game.dive, dx, dy);
}

export function pick(game, target) {
  if (game.screen === SCREEN_PLAY) usePick(game.dive, target);
}

export function plank(game, target) {
  if (game.screen === SCREEN_PLAY) layPlank(game.dive, target);
}

/** Click-to-walk: plans a route over charted cells that are wadeable right now. */
export function walkTo(game, cell) {
  if (game.screen !== SCREEN_PLAY) return;
  const dive = game.dive;
  const { level } = dive;
  if (cell < 0 || !dive.seen[cell] || level.grid[cell] !== FLOOR) {
    note(dive, 'You can only walk to rock you have charted.');
    return;
  }
  const tide = tideAt(level.cove, dive.coveTime);
  const from = dive.player.y * level.size + dive.player.x;
  const search = bfs(level.size, from, (i) => dive.seen[i] && level.grid[i] === FLOOR && isWadeable(level, i, tide));
  const route = pathTo(search, cell);
  if (!route) {
    note(dive, 'No dry way there on the chart at this tide.');
    return;
  }
  dive.autoPath = route;
}

/** One frame of play. */
export function update(game, dt, heldDirection) {
  game.clock += dt;
  if (game.screen !== SCREEN_PLAY) return;
  const dive = game.dive;
  if (dive.finishedAt === null) {
    const before = Math.floor(dive.coveTime / (dive.level.cove.period / 2));
    dive.coveTime += dt;
    const after = Math.floor(dive.coveTime / (dive.level.cove.period / 2));
    if (after !== before) {
      dive.events.push('turn');
      note(dive, tideRising(dive.level.cove, dive.coveTime) ? 'Low water. The tide turns and starts to flood.' : 'High water. The sea starts to fall back.', 3);
    }
  } else {
    dive.coveTime += dt;
  }
  updatePlayer(dive, dt, heldDirection);
  checkTide(dive);
  dive.notes = dive.notes.filter((n) => n.until > dive.coveTime);
  dive.effects = dive.effects.filter((e) => e.until > dive.coveTime);
  if (dive.finishedAt !== null && dive.coveTime - dive.finishedAt > FINISH_HOLD) {
    recordSplit(game.run, dive);
    game.screen = SCREEN_CLEAR;
  }
}

/** Seconds until the tide turns, for the gauge. */
export function turnIn(game) {
  const dive = game.dive;
  return secondsToTurn(dive.level.cove, dive.coveTime);
}
