// Builds one cove from its number and a seed: rock, heights, cairns, pickups, start and beacon,
// shaped so low water always opens a way through and high water always closes the short one.
import { COVES, HEIGHT_MAX, DEEP } from './config.js';
import { createRng, shuffle } from './rng.js';
import { carveMaze, braid, markCracks, findDeadEnds, floorNear, deadBranches, FLOOR } from './mazeGen.js';
import { buildHeights, placeCairns } from './terrain.js';
import { bfs, pathTo, tidePlan } from './pathfind.js';
import { tideRules } from './tide.js';

export const ITEM_PLANK = 'plank';
export const ITEM_PICK = 'pick';

/** Lowers cells on the route that stays open at high water until none does: the tide must matter. */
function closeHighWaterRoute(level, rng) {
  const { size, grid, heights, start, exit, cove } = level;
  for (let tries = 0; tries < 12; tries += 1) {
    const dryAtHigh = (i) => grid[i] === FLOOR && heights[i] > cove.high - DEEP;
    const route = pathTo(bfs(size, start, dryAtHigh), exit);
    if (!route) return;
    const candidates = route.filter((i) => i !== exit && !level.cairns.has(i));
    if (candidates.length === 0) return;
    const middle = candidates.slice(Math.floor(candidates.length * 0.25), Math.ceil(candidates.length * 0.8));
    const pool = middle.length > 0 ? middle : candidates;
    const cut = pool[Math.floor(rng() * pool.length)];
    heights[cut] = Math.max(cove.low - 0.6, cove.high - DEEP - 1.4 - rng());
  }
}

/** A whole cove, ready to play. */
export function buildCove(index, seed) {
  const cove = COVES[index];
  const rng = createRng((seed * 7919 + index * 104729 + 17) >>> 0);
  const size = cove.size;
  const grid = carveMaze(size, rng);
  braid(grid, size, rng, 0.38);
  const start = floorNear(grid, size, 1, 1, rng);
  const exit = floorNear(grid, size, size - 2, size - 2, rng);
  markCracks(grid, size, rng, 2 + index);
  const heights = buildHeights(grid, size, rng, cove);
  heights[start] = HEIGHT_MAX;
  heights[exit] = HEIGHT_MAX;
  const cairns = new Set([start, ...placeCairns(grid, size, heights, rng, 3 + index, new Set([start, exit]))]);

  const level = {
    index, cove, size, grid, heights, start, exit, cairns, seed,
    planks: new Map(),
    items: new Map(),
    deadEnds: new Set(),
    distToExit: null,
    stillAir: null,
    par: 0,
  };
  closeHighWaterRoute(level, rng);

  const ends = findDeadEnds(grid, size).filter((i) => i !== start && i !== exit && !cairns.has(i));
  for (const e of ends) level.deadEnds.add(e);
  shuffle(rng, ends).slice(0, cove.pickups).forEach((cell, k) => {
    level.items.set(cell, k % 3 === 2 ? ITEM_PICK : ITEM_PLANK);
  });

  const fromExit = bfs(size, exit, (i) => grid[i] === FLOOR);
  level.distToExit = fromExit.dist;
  level.stillAir = deadBranches(grid, size, new Set([start, exit]));
  const shortest = fromExit.dist[start];
  // Par: the best a surveyor who already knew the chart could do, plus time to find the way.
  const ideal = tidePlan(level, start, 0, exit, (i) => grid[i] === FLOOR, tideRules(level));
  level.ideal = ideal ? ideal.arrival : shortest * 0.24 + cove.period;
  level.par = Math.round(level.ideal * 1.4 + shortest * 0.25);
  return level;
}
