// Moving through a cove: steps on rock, slow wading, bumping into walls and deep water, picking
// things up, touching cairns, being swept back when the tide covers you, and reaching the beacon.
import { STEP_DRY, STEP_WADE, DEEP, SWEPT_PENALTY } from './config.js';
import { FLOOR, CRACK } from './mazeGen.js';
import { tideAt, depthAt, isWadeable, tideRising } from './tide.js';
import { floorHeight } from './terrain.js';
import { lookAround } from './sight.js';
import { note, effect, playerCell } from './dive.js';
import { ITEM_PICK } from './level.js';

/** Tries one step in a direction; queues it if a step is already under way. */
export function step(dive, dx, dy) {
  const p = dive.player;
  if (dive.finishedAt !== null) return false;
  if (p.progress < 1) {
    dive.queued = [dx, dy];
    return false;
  }
  p.facing = [dx, dy];
  const { level } = dive;
  const nx = p.x + dx;
  const ny = p.y + dy;
  if (nx < 0 || ny < 0 || nx >= level.size || ny >= level.size) return false;
  const target = ny * level.size + nx;
  const tide = tideAt(level.cove, dive.coveTime);
  if (level.grid[target] !== FLOOR) {
    p.bump = 0.12;
    dive.events.push('bump');
    if (level.grid[target] === CRACK) note(dive, dive.tools.pick > 0 ? 'Cracked wall. Q breaks it.' : 'Cracked wall. You have no pick left.');
    return false;
  }
  if (!isWadeable(level, target, tide)) {
    p.bump = 0.12;
    dive.events.push('deep');
    effect(dive, 'splash', target, 0.5);
    note(dive, `Too deep. That floor is ${floorHeight(level, target).toFixed(1)}; the tide is ${tide.toFixed(1)}.`);
    return false;
  }
  const wading = depthAt(level, target, tide) > 0;
  p.fromX = p.x;
  p.fromY = p.y;
  p.x = nx;
  p.y = ny;
  p.progress = 0;
  p.duration = wading ? STEP_WADE : STEP_DRY;
  dive.steps += 1;
  dive.trail.push(target);
  dive.events.push(wading ? 'wade' : 'step');
  if (wading) effect(dive, 'ripple', target, 0.6);
  arrive(dive, target);
  return true;
}

/** What happens on reaching a cell: pickups, cairns, the beacon, and fresh chart. */
function arrive(dive, cell) {
  const { level } = dive;
  lookAround(dive);
  const item = level.items.get(cell);
  if (item) {
    level.items.delete(cell);
    dive.tools[item] += 1;
    dive.events.push('pickup');
    note(dive, item === ITEM_PICK ? 'Found a pick. One more cracked wall.' : 'Found driftwood. One more plank.');
  }
  if (level.cairns.has(cell) && dive.player.lastCairn !== cell) {
    dive.player.lastCairn = cell;
    dive.events.push('cairn');
    note(dive, 'Cairn reached. If the sea takes you, you wake here.');
  }
  if (cell === level.exit) {
    dive.finishedAt = dive.coveTime;
    dive.autoPath = [];
    effect(dive, 'beacon', cell, 2.2);
    dive.events.push('finish');
  }
}

/** Advances the step in progress, then takes the next queued, held or planned step. */
export function updatePlayer(dive, dt, heldDirection) {
  const p = dive.player;
  if (p.bump > 0) p.bump = Math.max(0, p.bump - dt);
  if (p.progress < 1) {
    p.progress = Math.min(1, p.progress + dt / p.duration);
    if (p.progress < 1) return;
  }
  if (dive.finishedAt !== null) return;
  if (dive.queued) {
    const [dx, dy] = dive.queued;
    dive.queued = null;
    dive.autoPath = [];
    step(dive, dx, dy);
  } else if (heldDirection) {
    dive.autoPath = [];
    step(dive, heldDirection[0], heldDirection[1]);
  } else if (dive.autoPath.length > 0) {
    followPlan(dive);
  }
}

/** One step along a click-to-walk route, stopping if the water has closed it since. */
function followPlan(dive) {
  const { level, player } = dive;
  const next = dive.autoPath[0];
  const nx = next % level.size;
  const ny = (next - nx) / level.size;
  const moved = step(dive, nx - player.x, ny - player.y);
  if (moved) dive.autoPath.shift();
  else {
    dive.autoPath = [];
    note(dive, 'The way you marked has flooded. Stopped.');
  }
}

/** Sweeps the player back to the last cairn if the water over them is too deep; warns before it. */
export function checkTide(dive) {
  const { level, player } = dive;
  if (dive.finishedAt !== null || player.progress < 1) return;
  const cell = playerCell(dive);
  const tide = tideAt(level.cove, dive.coveTime);
  const depth = depthAt(level, cell, tide);
  if (depth >= DEEP) {
    effect(dive, 'swept', cell, 1.2);
    const home = player.lastCairn;
    player.x = home % level.size;
    player.y = (home - player.x) / level.size;
    player.fromX = player.x;
    player.fromY = player.y;
    dive.coveTime += SWEPT_PENALTY;
    dive.swept += 1;
    dive.autoPath = [];
    dive.trail.push(-1, home);
    dive.events.push('swept');
    note(dive, `Swept back to the cairn. +${SWEPT_PENALTY} s.`, 3.4);
    lookAround(dive);
    return;
  }
  if (depth > DEEP * 0.45 && tideRising(level.cove, dive.coveTime) && dive.warnedAt !== cell) {
    dive.warnedAt = cell;
    dive.events.push('warn');
    note(dive, 'Water at your waist and rising. Get to higher rock.');
  }
}
