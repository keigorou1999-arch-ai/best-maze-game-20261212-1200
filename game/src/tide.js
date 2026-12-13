// The tide clock: one smooth ebb and flood per cove period, starting at low water.
import { DEEP, STEP_DRY, STEP_WADE } from './config.js';
import { floorHeight } from './terrain.js';

/** Sea level at cove time t (seconds). */
export function tideAt(cove, t) {
  const phase = (t / cove.period) * Math.PI * 2;
  return cove.low + (cove.high - cove.low) * (0.5 - 0.5 * Math.cos(phase));
}

/** True while the water is coming in. */
export function tideRising(cove, t) {
  return (t % cove.period) < cove.period / 2;
}

/** Seconds until the tide next turns (high water if rising, low water if falling). */
export function secondsToTurn(cove, t) {
  const half = cove.period / 2;
  return half - (t % half);
}

/** Water depth over a cell at a tide level; zero or less means dry. */
export function depthAt(level, index, tide) {
  return tide - floorHeight(level, index);
}

/** A cell you may step onto at this tide: dry or shallow enough to wade. */
export function isWadeable(level, index, tide) {
  return depthAt(level, index, tide) < DEEP;
}

/** The tide's rules as the timed route search (pathfind.tidePlan) needs them. */
export function tideRules(level) {
  return {
    depthAt: (i, t) => tideAt(level.cove, t) - floorHeight(level, i),
    deep: DEEP,
    period: level.cove.period,
    // One tick is a dry step; a wade takes two. Both a shade longer than the real step, so a plan
    // read off this search is never faster than the player can walk it.
    tick: Math.max(STEP_DRY, STEP_WADE / 2) + 0.02,
  };
}

/** The first tide time from t on at which a cell becomes too deep, or Infinity if it never does. */
export function secondsUntilDeep(level, index, t) {
  const limit = floorHeight(level, index) + DEEP;
  if (limit >= level.cove.high) return Infinity;
  for (let dt = 0; dt <= level.cove.period; dt += 0.25) {
    if (tideAt(level.cove, t + dt) >= limit) return dt;
  }
  return Infinity;
}
