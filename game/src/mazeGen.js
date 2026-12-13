// Carves the rock of a cove: a perfect maze, some dead ends opened into loops, and cracked walls
// a pick can break. Cells are WALL, FLOOR or CRACK on a size x size grid (size odd).
import { pickInt, shuffle } from './rng.js';

export const WALL = 0;
export const FLOOR = 1;
export const CRACK = 2;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Recursive-backtracker maze carved iteratively from (1, 1). */
export function carveMaze(size, rng) {
  const grid = new Uint8Array(size * size);
  const stack = [[1, 1]];
  grid[size + 1] = FLOOR;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = shuffle(rng, DIRS.slice()).filter(([dx, dy]) => {
      const nx = x + dx * 2;
      const ny = y + dy * 2;
      return nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny * size + nx] === WALL;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = options[0];
    grid[(y + dy) * size + (x + dx)] = FLOOR;
    grid[(y + dy * 2) * size + (x + dx * 2)] = FLOOR;
    stack.push([x + dx * 2, y + dy * 2]);
  }
  return grid;
}

/** Floor neighbours of a cell, as indices. */
export function floorNeighbours(grid, size, index) {
  const x = index % size;
  const y = (index - x) / size;
  const found = [];
  for (const [dx, dy] of DIRS) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
    const n = ny * size + nx;
    if (grid[n] === FLOOR) found.push(n);
  }
  return found;
}

/** Every floor cell with exactly one way out. */
export function findDeadEnds(grid, size) {
  const ends = [];
  for (let i = 0; i < grid.length; i += 1) {
    if (grid[i] === FLOOR && floorNeighbours(grid, size, i).length === 1) ends.push(i);
  }
  return ends;
}

/** Walls standing between two floor cells in a line, inside the border: the ones worth opening. */
function innerWalls(grid, size) {
  const walls = [];
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      const i = y * size + x;
      if (grid[i] !== WALL) continue;
      const across = grid[i - 1] === FLOOR && grid[i + 1] === FLOOR && grid[i - size] === WALL && grid[i + size] === WALL;
      const down = grid[i - size] === FLOOR && grid[i + size] === FLOOR && grid[i - 1] === WALL && grid[i + 1] === WALL;
      if (across || down) walls.push(i);
    }
  }
  return walls;
}

/** Opens a share of the dead ends into loops, so the tide can close one route while another stays dry. */
export function braid(grid, size, rng, share) {
  const ends = shuffle(rng, findDeadEnds(grid, size));
  const quota = Math.floor(ends.length * share);
  let opened = 0;
  for (const end of ends) {
    if (opened >= quota) break;
    if (floorNeighbours(grid, size, end).length !== 1) continue;
    const x = end % size;
    const y = (end - x) / size;
    const choices = shuffle(rng, DIRS.slice()).filter(([dx, dy]) => {
      const wx = x + dx;
      const wy = y + dy;
      const fx = x + dx * 2;
      const fy = y + dy * 2;
      return fx > 0 && fy > 0 && fx < size - 1 && fy < size - 1 && grid[wy * size + wx] === WALL && grid[fy * size + fx] === FLOOR;
    });
    if (choices.length === 0) continue;
    const [dx, dy] = choices[0];
    grid[(y + dy) * size + (x + dx)] = FLOOR;
    opened += 1;
  }
}

/** Marks some inner walls as cracked: a pick turns one into floor, a shortcut the maze never had. */
export function markCracks(grid, size, rng, count) {
  const walls = shuffle(rng, innerWalls(grid, size));
  const cracked = [];
  for (const w of walls) {
    if (cracked.length >= count) break;
    const x = w % size;
    const y = (w - x) / size;
    const tooClose = cracked.some((c) => Math.abs((c % size) - x) + Math.abs(Math.floor(c / size) - y) < 5);
    if (tooClose) continue;
    grid[w] = CRACK;
    cracked.push(w);
  }
  return cracked;
}

/** A random floor cell index near a corner, for placing the start or the exit. */
export function floorNear(grid, size, cx, cy, rng) {
  let best = -1;
  let bestScore = Infinity;
  for (let i = 0; i < grid.length; i += 1) {
    if (grid[i] !== FLOOR) continue;
    const x = i % size;
    const y = (i - x) / size;
    const score = Math.abs(x - cx) + Math.abs(y - cy) + pickInt(rng, 3);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

/**
 * Floor cells that lie in dead-end branches: prune every dead end, then whatever became one, until
 * only passages that go somewhere are left. `keep` cells (start, beacon) are never pruned.
 */
export function deadBranches(grid, size, keep) {
  const pruned = new Uint8Array(size * size);
  const degree = new Uint8Array(size * size);
  const queue = [];
  for (let i = 0; i < grid.length; i += 1) {
    if (grid[i] !== FLOOR) continue;
    degree[i] = floorNeighbours(grid, size, i).length;
    if (degree[i] <= 1 && !keep.has(i)) queue.push(i);
  }
  while (queue.length > 0) {
    const i = queue.pop();
    if (pruned[i]) continue;
    pruned[i] = 1;
    for (const n of floorNeighbours(grid, size, i)) {
      if (pruned[n] || keep.has(n)) continue;
      degree[n] -= 1;
      if (degree[n] <= 1) queue.push(n);
    }
  }
  return pruned;
}
