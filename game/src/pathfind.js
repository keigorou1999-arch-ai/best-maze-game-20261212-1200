// Breadth-first search over the cove grid, for click-to-walk, the autopilot and level shaping.

const STEPS = [1, -1, 0, 0];

/** Distances and back-links from `from` over cells `passable(index)` allows. */
export function bfs(size, from, passable) {
  const dist = new Int32Array(size * size).fill(-1);
  const prev = new Int32Array(size * size).fill(-1);
  const queue = new Int32Array(size * size);
  let head = 0;
  let tail = 0;
  dist[from] = 0;
  queue[tail++] = from;
  while (head < tail) {
    const i = queue[head++];
    const x = i % size;
    const y = (i - x) / size;
    for (let k = 0; k < 4; k += 1) {
      const nx = x + STEPS[k];
      const ny = y + STEPS[3 - k];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const n = ny * size + nx;
      if (dist[n] !== -1 || !passable(n)) continue;
      dist[n] = dist[i] + 1;
      prev[n] = i;
      queue[tail++] = n;
    }
  }
  return { dist, prev };
}

/**
 * Earliest-arrival search that knows the tide. The tide repeats every period, so a state is a
 * cell and a moment of the cycle, counted in ticks: being somewhere at the same point of the
 * cycle later is never better. Each tick you may wait where you stand or step (a dry step takes
 * one tick, wading two), and every state you pass through must be safe from the sea.
 * `allowed(index)` limits the cells. Returns { arrival, moves: [{ from, cell, depart }] } or null.
 */
export function tidePlan(level, from, t0, target, allowed, rules) {
  const { size } = level;
  const { depthAt, deep, period, tick } = rules;
  const phases = Math.round(period / tick);
  const cells = size * size;
  const t0Tick = Math.round(t0 / tick);
  const parent = new Int32Array(cells * phases).fill(-2);
  const keyOf = (cell, d) => cell * phases + ((t0Tick + d) % phases);
  const safe = (cell, d) => depthAt(cell, (t0Tick + d) * tick) < deep;
  if (from === target) return { arrival: t0, moves: [] };
  const limit = phases * 6;
  const layers = [[from], [], []];
  parent[keyOf(from, 0)] = -1;
  let found = -1;
  let d = 0;
  for (; d < limit && found < 0; d += 1) {
    const layer = layers[d % 3];
    if (layer.length === 0 && layers[(d + 1) % 3].length === 0 && layers[(d + 2) % 3].length === 0) break;
    const reach = (from, n, cost) => {
      const key = keyOf(n, d + cost);
      if (parent[key] !== -2 || !safe(n, d + cost)) return;
      parent[key] = keyOf(from, d);
      layers[(d + cost) % 3].push(n);
      if (n === target) found = d + cost;
    };
    // Standing still is claimed first, so a plan waits where it can rather than wandering about.
    for (let k = 0; k < layer.length; k += 1) reach(layer[k], layer[k], 1);
    for (let k = 0; k < layer.length && found < 0; k += 1) {
      const cell = layer[k];
      const x = cell % size;
      const y = (cell - x) / size;
      for (let s = 0; s < 4; s += 1) {
        const nx = x + STEPS[s];
        const ny = y + STEPS[3 - s];
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const n = ny * size + nx;
        if (!allowed(n)) continue;
        reach(cell, n, depthAt(n, (t0Tick + d) * tick) > 0 ? 2 : 1);
      }
    }
    layer.length = 0;
  }
  if (found < 0) return null;
  // Walk the parents back from the target, then read off where each step leaves from and when.
  const chain = [];
  let key = keyOf(target, found);
  while (key !== -1) {
    chain.push(key);
    key = parent[key];
  }
  chain.reverse();
  const tickOf = (k) => k % phases;
  const moves = [];
  let elapsed = 0;
  for (let k = 1; k < chain.length; k += 1) {
    const a = Math.floor(chain[k - 1] / phases);
    const b = Math.floor(chain[k] / phases);
    const gap = (tickOf(chain[k]) - tickOf(chain[k - 1]) + phases) % phases;
    if (a !== b) moves.push({ from: a, cell: b, depart: t0 + elapsed * tick });
    elapsed += gap;
  }
  return { arrival: t0 + found * tick, moves };
}

/** The cells from just after `from` to `to`, or null when `to` was not reached. */
export function pathTo(search, to) {
  if (search.dist[to] < 0) return null;
  const path = [];
  for (let i = to; search.prev[i] !== -1; i = search.prev[i]) path.push(i);
  return path.reverse();
}
