// What the lantern shows: cells in line of sight within SIGHT cells. Whatever it shows is inked
// onto the chart for good.
import { SIGHT } from './config.js';
import { FLOOR } from './mazeGen.js';

/** True when nothing but floor lies between the centres of two cells. */
function lineIsClear(level, ax, ay, bx, by) {
  const { size, grid } = level;
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 3);
  for (let s = 1; s < steps; s += 1) {
    const t = s / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const y = Math.round(ay + (by - ay) * t);
    if (x === bx && y === by) return true;
    if (grid[y * size + x] !== FLOOR) return false;
  }
  return true;
}

/** Marks every cell the player can see now in `visible` (cleared first) and in `seen` for good. */
export function lookAround(state) {
  const { level, visible, seen, player } = state;
  const { size } = level;
  visible.fill(0);
  const reach = Math.ceil(SIGHT);
  const newly = [];
  for (let y = Math.max(0, player.y - reach); y <= Math.min(size - 1, player.y + reach); y += 1) {
    for (let x = Math.max(0, player.x - reach); x <= Math.min(size - 1, player.x + reach); x += 1) {
      if (Math.hypot(x - player.x, y - player.y) > SIGHT) continue;
      if (!lineIsClear(level, player.x, player.y, x, y)) continue;
      const i = y * size + x;
      visible[i] = 1;
      if (!seen[i]) {
        seen[i] = 1;
        newly.push(i);
      }
    }
  }
  return newly;
}

/** Share of the cove's cells already on the chart, 0 to 1. */
export function chartedShare(state) {
  let n = 0;
  for (let i = 0; i < state.seen.length; i += 1) n += state.seen[i];
  return n / state.seen.length;
}
