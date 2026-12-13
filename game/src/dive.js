// One attempt at one cove: the player, the clock, the chart so far, tools in hand, and the
// little notes and effects the screen shows. Rules that change it live in player.js and tools.js.
import { lookAround } from './sight.js';

/** A fresh attempt at a built cove. */
export function createDive(level) {
  const { size, start } = level;
  const sx = start % size;
  const sy = (start - sx) / size;
  const dive = {
    level,
    coveTime: 0,
    visible: new Uint8Array(size * size),
    seen: new Uint8Array(size * size),
    trail: [start],
    player: { x: sx, y: sy, fromX: sx, fromY: sy, progress: 1, duration: 1, facing: [1, 0], lastCairn: start, bump: 0 },
    tools: { pick: level.cove.pick, plank: level.cove.plank },
    used: { pick: 0, plank: 0 },
    steps: 0,
    swept: 0,
    queued: null,
    autoPath: [],
    notes: [],
    effects: [],
    events: [],
    warnedAt: -1,
    finishedAt: null,
    lastTideHalf: 0,
  };
  lookAround(dive);
  return dive;
}

/** Shows a short line under the view for a few seconds; the same line is never stacked twice. */
export function note(dive, text, seconds = 2.6) {
  const same = dive.notes.find((n) => n.text === text);
  if (same) {
    same.until = dive.coveTime + seconds;
    return;
  }
  dive.notes.push({ text, until: dive.coveTime + seconds });
  if (dive.notes.length > 2) dive.notes.shift();
}

/** Starts a short visual effect at a cell (splash, dust, sweep, beacon). */
export function effect(dive, kind, cell, seconds = 0.7) {
  dive.effects.push({ kind, cell, born: dive.coveTime, until: dive.coveTime + seconds });
}

/** The player's cell index. */
export function playerCell(dive) {
  return dive.player.y * dive.level.size + dive.player.x;
}
