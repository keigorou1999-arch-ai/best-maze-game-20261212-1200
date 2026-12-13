// Screenshot scenes behind ?shot=<name>. Each plays the real rules forward from a fresh cove with
// an autopilot (plan the earliest arrival the tide allows, waiting on safe rock where it must,
// poke into a few dead ends on the way), so every frame is what a real run looks like and the
// same seed always gives the same picture.
import { COVES } from './config.js';
import { createGame, openCove, advance, update, SCREEN_PLAY, SCREEN_CLEAR, SCREEN_FINAL, SCREEN_TITLE } from './game.js';
import { step } from './player.js';
import { usePick, layPlank } from './tools.js';
import { tideAt, tideRising, isWadeable, secondsUntilDeep, tideRules } from './tide.js';
import { chartedShare } from './sight.js';
import { floorHeight } from './terrain.js';
import { bfs, pathTo, tidePlan } from './pathfind.js';
import { FLOOR, CRACK } from './mazeGen.js';
import { createRng, shuffle } from './rng.js';

const DT = 1 / 60;

/**
 * The autopilot's use of tools, as a player would: break a cracked wall beside it when the far
 * side is at least 6 steps nearer the target, and plank over water that cuts the short way.
 */
function useToolsOnTheWay(dive, here, target) {
  const { level } = dive;
  const s = level.size;
  const toTarget = bfs(s, target, (i) => level.grid[i] === FLOOR).dist;
  if (dive.tools.pick > 0) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const wall = here + dy * s + dx;
      const beyond = here + dy * s * 2 + dx * 2;
      if (level.grid[wall] !== CRACK || beyond < 0 || beyond >= level.grid.length || level.grid[beyond] !== FLOOR) continue;
      if (toTarget[beyond] >= 0 && toTarget[beyond] + 6 < toTarget[here]) {
        dive.player.facing = [dx, dy];
        return usePick(dive, wall);
      }
    }
  }
  if (dive.tools.plank > 0 && dive.coveTime > 3) {
    const route = pathTo(bfs(s, here, (i) => level.grid[i] === FLOOR), target);
    const next = route && route[0];
    if (next !== undefined && next !== null) {
      const depth = tideAt(level.cove, dive.coveTime) - floorHeight(level, next);
      if (depth >= 1 && depth < 3.6 && tideRising(level.cove, dive.coveTime)) return layPlank(dive, next);
    }
  }
  return false;
}

/**
 * Next move toward a target cell: follow a timed plan from tidePlan, waiting where it says to wait,
 * and plan again when the walk falls behind it. Returns false when the target can't be reached.
 */
function pilot(dive, target) {
  const { level, player } = dive;
  const here = player.y * level.size + player.x;
  if (here === target) return true;
  if (useToolsOnTheWay(dive, here, target)) {
    dive.pilotPlan = null;
    return true;
  }
  let plan = dive.pilotPlan;
  const move = plan && plan.target === target ? plan.moves[plan.k] : null;
  if (!move || move.from !== here || dive.coveTime - move.depart > 0.35) {
    const allowed = (i) => level.grid[i] === FLOOR && (i !== level.exit || target === level.exit);
    const found = tidePlan(level, here, dive.coveTime, target, allowed, tideRules(level));
    plan = found ? { target, moves: found.moves, k: 0 } : null;
    dive.pilotPlan = plan;
  }
  if (plan) {
    const next = plan.moves[plan.k];
    if (next && dive.coveTime + 1e-6 >= next.depart) {
      plan.k += 1;
      step(dive, (next.cell % level.size) - player.x, Math.floor(next.cell / level.size) - player.y);
    }
    return true;
  }
  const tide = tideAt(level.cove, dive.coveTime);
  const open = (i) => level.grid[i] === FLOOR && isWadeable(level, i, tide);
  if (secondsUntilDeep(level, here, dive.coveTime) < 4) {
    // Climb: the highest open cell within a few steps.
    const near = bfs(level.size, here, open);
    let best = here;
    for (let i = 0; i < near.dist.length; i += 1) {
      if (near.dist[i] > 0 && near.dist[i] < 7 && floorHeight(level, i) > floorHeight(level, best)) best = i;
    }
    const climb = pathTo(near, best);
    if (climb && climb.length > 0) step(dive, (climb[0] % level.size) - player.x, Math.floor(climb[0] / level.size) - player.y);
  }
  return false;
}

/** Dead ends worth a look on the way: ones the autopilot can reach from the start inside 12 s. */
export function detours(level, count, seed) {
  const rng = createRng(seed + 99);
  const rules = tideRules(level);
  const allowed = (i) => level.grid[i] === FLOOR && i !== level.exit;
  const ends = shuffle(rng, [...level.deadEnds]).filter((e) => {
    if (level.distToExit[e] < 0) return false;
    const plan = tidePlan(level, level.start, 0, e, allowed, rules);
    return plan && plan.arrival < 12;
  });
  return ends.slice(0, count).sort((a, b) => level.distToExit[b] - level.distToExit[a]);
}

/** Plays the current cove under the autopilot until `stop(dive)` or the time runs out. */
export function playCove(game, { waypoints = [], stop = () => false, limit = 400 } = {}) {
  const dive = game.dive;
  const goals = [...waypoints, dive.level.exit];
  while (game.screen === SCREEN_PLAY && dive.coveTime < limit) {
    if (stop(dive)) return;
    const here = dive.player.y * dive.level.size + dive.player.x;
    if (goals.length > 1 && here === goals[0]) goals.shift();
    if (dive.player.progress >= 1 && dive.finishedAt === null) {
      const reachable = pilot(dive, goals[0]);
      if (!reachable && goals.length > 1) goals.shift();
    }
    update(game, DT, null);
  }
}

export function freshGame(seed, coveIndex) {
  const game = createGame(seed);
  openCove(game, coveIndex);
  game.screen = SCREEN_PLAY;
  return game;
}

/** Cover: Brine Hollow half charted, the tide high and still coming in, the player wading. */
function scenePlay(seed) {
  const game = freshGame(seed, 2);
  const level = game.dive.level;
  playCove(game, {
    waypoints: detours(level, 6, seed),
    limit: 200,
    stop: (d) => {
      if (d.player.progress < 1) return false;
      const here = d.player.y * level.size + d.player.x;
      const tide = tideAt(level.cove, d.coveTime);
      const wading = tide - floorHeight(level, here) > 0.1;
      return chartedShare(d) > 0.42 && tide > level.cove.high * 0.72 && tideRising(level.cove, d.coveTime) && wading;
    },
  });
  return game;
}

/** The cracked wall nearest the start that opens onto floor, with the floor cell beside it. */
function nearestCrack(level) {
  const s = level.size;
  let best = null;
  for (let c = 0; c < level.grid.length; c += 1) {
    if (level.grid[c] !== CRACK) continue;
    for (const side of [c - 1, c + 1, c - s, c + s]) {
      if (level.grid[side] !== FLOOR || level.distToExit[side] < 0) continue;
      const far = Math.abs((side % s) - (level.start % s)) + Math.abs(Math.floor(side / s) - Math.floor(level.start / s));
      if (!best || far < best.far) best = { crack: c, side, far };
    }
  }
  return best;
}

/** Tools: Kelp Cathedral, a cracked wall broken, then a plank laid over water too deep to wade. */
function sceneTools(seed) {
  const game = freshGame(seed, 3);
  const dive = game.dive;
  const level = dive.level;
  const s = level.size;
  const target = nearestCrack(level);
  if (target) {
    playCove(game, { waypoints: [target.side], stop: (d) => d.player.y * s + d.player.x === target.side && d.player.progress >= 1, limit: 200 });
    dive.player.facing = [(target.crack % s) - dive.player.x, Math.floor(target.crack / s) - dive.player.y];
    usePick(dive, target.crack);
    for (let k = 0; k < 20; k += 1) update(game, DT, null);
  }
  // Walk on until the short way to the beacon is cut by water a plank would lift you over.
  let blocked = -1;
  playCove(game, {
    limit: 300,
    stop: (d) => {
      if (d.player.progress < 1 || d.coveTime < 6) return false;
      const here = d.player.y * s + d.player.x;
      const route = pathTo(bfs(s, here, (i) => level.grid[i] === FLOOR), level.exit);
      if (!route || route.length === 0) return false;
      const depth = tideAt(level.cove, d.coveTime) - floorHeight(level, route[0]);
      if (depth >= 1 && depth < 3.4) {
        blocked = route[0];
        return true;
      }
      return false;
    },
  });
  if (blocked >= 0) {
    const dx = (blocked % s) - dive.player.x;
    const dy = Math.floor(blocked / s) - dive.player.y;
    step(dive, dx, dy);
    for (let k = 0; k < 12; k += 1) update(game, DT, null);
    layPlank(dive, blocked);
    for (let k = 0; k < 8; k += 1) update(game, DT, null);
    step(dive, dx, dy);
    for (let k = 0; k < 4; k += 1) update(game, DT, null);
  }
  return game;
}

/** The final tally after a whole run of five coves under the autopilot. */
function sceneFinal(seed) {
  const game = createGame(seed);
  advance(game);
  for (let c = 0; c < COVES.length; c += 1) {
    advance(game);
    playCove(game, { waypoints: detours(game.dive.level, 1, seed + c) });
    if (game.screen !== SCREEN_CLEAR) break;
    advance(game);
  }
  if (game.screen !== SCREEN_FINAL) game.screen = SCREEN_FINAL;
  return game;
}

/** The beacon reached at the end of Drowned Bell, chart inking itself in. */
function sceneClear(seed) {
  const game = freshGame(seed, 4);
  playCove(game, { waypoints: detours(game.dive.level, 2, seed), limit: 500 });
  return game;
}

/** A game frozen on the named scene. */
export function buildShot(name, seed) {
  if (name === 'play') return scenePlay(seed);
  if (name === 'tools') return sceneTools(seed);
  if (name === 'final') return sceneFinal(seed);
  if (name === 'clear') return sceneClear(seed);
  const game = createGame(seed);
  game.screen = SCREEN_TITLE;
  return game;
}
