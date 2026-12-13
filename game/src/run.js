// The whole run of five coves: the time, steps and sweeps of each, the totals, and best times kept
// in localStorage between visits.
import { COVES } from './config.js';

const STORE_KEY = 'ebbway.best.v1';

/** A new run on a seed. */
export function createRun(seed) {
  return { seed, coveIndex: 0, splits: [] };
}

/** Records a finished cove. */
export function recordSplit(run, dive) {
  run.splits.push({
    name: dive.level.cove.name,
    time: dive.finishedAt,
    par: dive.level.par,
    steps: dive.steps,
    swept: dive.swept,
    tools: dive.used.pick + dive.used.plank,
    chart: { level: dive.level, seen: dive.seen.slice(), trail: dive.trail.slice() },
  });
}

/** Sums of the run so far. */
export function runTotals(run) {
  const sum = (key) => run.splits.reduce((s, x) => s + x[key], 0);
  return { time: sum('time'), par: sum('par'), steps: sum('steps'), swept: sum('swept'), tools: sum('tools') };
}

/** A title for a finished run, from how it compares with par and how often the sea won. */
export function runTitle(run) {
  const t = runTotals(run);
  const ratio = t.time / Math.max(1, t.par);
  if (ratio <= 0.9 && t.swept === 0) return 'Harbourmaster';
  if (ratio <= 1.05) return 'Tide-reader';
  if (ratio <= 1.4) return 'Rockpool hand';
  return 'Castaway';
}

/** Formats seconds as m:ss.t */
export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}

/** Best times by cove name plus the best whole run, or empty when storage is unavailable. */
export function loadBest() {
  try {
    const raw = globalThis.localStorage?.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Saves any new bests from the run; returns the names that improved. */
export function saveBest(run) {
  const best = loadBest();
  const improved = [];
  for (const s of run.splits) {
    if (!(best[s.name] <= s.time)) {
      best[s.name] = s.time;
      improved.push(s.name);
    }
  }
  if (run.splits.length === COVES.length) {
    const total = runTotals(run).time;
    if (!(best.run <= total)) {
      best.run = total;
      improved.push('run');
    }
  }
  try {
    globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify(best));
  } catch {
    // Private browsing: bests just aren't kept.
  }
  return improved;
}
