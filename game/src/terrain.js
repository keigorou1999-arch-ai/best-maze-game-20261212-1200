// The lie of the land: a height from 0 to 9 for every floor cell, from smooth value noise, a bowl
// where a cove has one, and cairns (height 9) that the highest tide never reaches.
import { HEIGHT_MAX } from './config.js';
import { FLOOR, CRACK } from './mazeGen.js';
import { shuffle } from './rng.js';

/** Smooth noise on a size x size grid: random values on a coarse lattice, eased in between. */
function valueNoise(size, rng, spacing) {
  const lattice = Math.ceil(size / spacing) + 2;
  const knots = new Float32Array(lattice * lattice);
  for (let i = 0; i < knots.length; i += 1) knots[i] = rng();
  const ease = (t) => t * t * (3 - 2 * t);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const gx = x / spacing;
      const gy = y / spacing;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const tx = ease(gx - ix);
      const ty = ease(gy - iy);
      const k = (u, v) => knots[(iy + v) * lattice + (ix + u)];
      const top = k(0, 0) + (k(1, 0) - k(0, 0)) * tx;
      const bottom = k(0, 1) + (k(1, 1) - k(0, 1)) * tx;
      out[y * size + x] = top + (bottom - top) * ty;
    }
  }
  return out;
}

/** Heights for every cell; walls get the cairn height so nothing reads them as sea floor. */
export function buildHeights(grid, size, rng, cove) {
  const broad = valueNoise(size, rng, 7);
  const fine = valueNoise(size, rng, 3);
  const heights = new Float32Array(size * size);
  const centre = (size - 1) / 2;
  for (let i = 0; i < heights.length; i += 1) {
    if (grid[i] !== FLOOR && grid[i] !== CRACK) {
      heights[i] = HEIGHT_MAX;
      continue;
    }
    const x = i % size;
    const y = (i - x) / size;
    let h = broad[i] * 0.72 + fine[i] * 0.28;
    if (cove.bowl) {
      const r = Math.hypot(x - centre, y - centre) / centre;
      h -= cove.bowl * Math.max(0, 1 - r * 1.6);
    }
    // Never lower than low water allows wading over: every cove opens fully at the ebb.
    heights[i] = Math.max(cove.low - 0.6, Math.min(8.4, h * 9 - 0.4));
  }
  return heights;
}

/** Raises a few well-spread floor cells to cairn height: the places the sea sends you back to. */
export function placeCairns(grid, size, heights, rng, count, taken) {
  const cells = [];
  for (let i = 0; i < grid.length; i += 1) if (grid[i] === FLOOR && !taken.has(i)) cells.push(i);
  shuffle(rng, cells);
  const cairns = [];
  for (const c of cells) {
    if (cairns.length >= count) break;
    const x = c % size;
    const y = (c - x) / size;
    const near = [...taken, ...cairns].some((o) => Math.abs((o % size) - x) + Math.abs(Math.floor(o / size) - y) < size * 0.45);
    if (near) continue;
    cairns.push(c);
  }
  for (const c of cairns) heights[c] = HEIGHT_MAX;
  return cairns;
}

/** Floor height of a cell as it stands now: its rock plus any planks laid on it. */
export function floorHeight(level, index) {
  return Math.min(HEIGHT_MAX, level.heights[index] + (level.planks.get(index) ?? 0));
}
