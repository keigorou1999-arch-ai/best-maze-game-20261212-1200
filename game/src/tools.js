// The two tools that change the route: a pick that breaks a cracked wall into a new passage, and a
// driftwood plank that lifts one floor cell clear of the tide by PLANK_RAISE.
import { PLANK_RAISE, DEEP } from './config.js';
import { FLOOR, CRACK, deadBranches } from './mazeGen.js';
import { bfs } from './pathfind.js';
import { note, effect, playerCell } from './dive.js';
import { floorHeight } from './terrain.js';

/** The cell the player faces. */
export function facingCell(dive) {
  const { player, level } = dive;
  const x = player.x + player.facing[0];
  const y = player.y + player.facing[1];
  if (x < 0 || y < 0 || x >= level.size || y >= level.size) return -1;
  return y * level.size + x;
}

/** True when a cell touches the player's own cell edge to edge. */
function isAdjacent(dive, cell) {
  const { size } = dive.level;
  const x = cell % size;
  const y = (cell - x) / size;
  return Math.abs(x - dive.player.x) + Math.abs(y - dive.player.y) === 1;
}

/** Breaks a cracked wall next to the player (the faced one by default). */
export function usePick(dive, target = facingCell(dive)) {
  const { level } = dive;
  if (target < 0 || level.grid[target] !== CRACK || !isAdjacent(dive, target)) {
    note(dive, 'Face a cracked wall to use the pick.');
    return false;
  }
  if (dive.tools.pick <= 0) {
    note(dive, 'No pick left. Driftwood and picks wash up in dead ends.');
    return false;
  }
  level.grid[target] = FLOOR;
  dive.tools.pick -= 1;
  dive.used.pick += 1;
  level.distToExit = bfs(level.size, level.exit, (i) => level.grid[i] === FLOOR).dist;
  level.stillAir = deadBranches(level.grid, level.size, new Set([level.start, level.exit]));
  effect(dive, 'dust', target, 0.8);
  dive.events.push('pick');
  note(dive, 'The wall gives. A new way through.');
  return true;
}

/** Lays a plank on the faced floor cell, or underfoot when facing rock. */
export function layPlank(dive, target = -1) {
  const { level } = dive;
  let cell = target;
  if (cell < 0) {
    const ahead = facingCell(dive);
    cell = ahead >= 0 && level.grid[ahead] === FLOOR ? ahead : playerCell(dive);
  }
  if (level.grid[cell] !== FLOOR || (cell !== playerCell(dive) && !isAdjacent(dive, cell))) {
    note(dive, 'Planks go on floor next to you, or under your feet.');
    return false;
  }
  if (dive.tools.plank <= 0) {
    note(dive, 'No planks left. Search the dead ends for driftwood.');
    return false;
  }
  if (floorHeight(level, cell) + DEEP > level.cove.high) {
    note(dive, 'Even high water stays wadeable there. Save the plank.');
    return false;
  }
  level.planks.set(cell, (level.planks.get(cell) ?? 0) + PLANK_RAISE);
  dive.tools.plank -= 1;
  dive.used.plank += 1;
  effect(dive, 'plank', cell, 0.6);
  dive.events.push('plank');
  note(dive, `Plank laid. That floor now stands at ${floorHeight(level, cell).toFixed(1)}.`);
  return true;
}
