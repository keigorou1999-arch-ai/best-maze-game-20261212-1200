// Every tunable number of Ebbway in one place: the five coves, the screen layout, timings, palette.

/** Logical canvas size; the page scales it to fit the window. */
export const SCREEN = { width: 1280, height: 720 };

/** The play view on the left and the paper panel (stats, tide gauge, chart, tools) on the right. */
export const LAYOUT = {
  view: { x: 0, y: 0, w: 820, h: 720 },
  panel: { x: 820, y: 0, w: 460, h: 720 },
  chart: { x: 840, y: 214, w: 420, h: 412 },
};

/** Pixels per maze cell in the play view. */
export const TILE = 30;

/** Seconds a step takes on dry rock, and wading through water shallower than one height unit. */
export const STEP_DRY = 0.1;
export const STEP_WADE = 0.24;
/** Water this deep (tide minus floor height) can't be entered; standing in it means being swept. */
export const DEEP = 1;
/** Seconds added to the cove clock (and the tide) when the sea sweeps you back to a cairn. */
export const SWEPT_PENALTY = 10;
/** Cells you can see around you, in cells. */
export const SIGHT = 5.5;
/** Highest floor; cairns stand at it and never flood. */
export const HEIGHT_MAX = 9;
/** A plank raises the floor under it by this much. */
export const PLANK_RAISE = 3;

/**
 * The five coves, each harder for a stated reason: bigger, a quicker tide that climbs higher,
 * fewer dry corridors. period: seconds for one full ebb-and-flood; low/high: tide range.
 */
export const COVES = [
  { name: 'Limpet Steps', size: 19, period: 48, low: 0.6, high: 4.2, bowl: 0, pick: 1, plank: 1, pickups: 1,
    why: 'A gentle tide. Feel the draft: air only moves in passages that go somewhere.' },
  { name: 'Gullwing Cut', size: 23, period: 44, low: 0.8, high: 4.7, bowl: 0, pick: 1, plank: 1, pickups: 2,
    why: 'The flood reaches the middle shelf. Low passages stay shut for longer.' },
  { name: 'Brine Hollow', size: 27, period: 40, low: 1.0, high: 5.1, bowl: 0.45, pick: 1, plank: 2, pickups: 2,
    why: 'A deep bowl in the centre floods first. Go round it, or plank across.' },
  { name: 'Kelp Cathedral', size: 31, period: 36, low: 1.2, high: 5.5, bowl: 0, pick: 2, plank: 2, pickups: 3,
    why: 'Long galleries and a quicker tide. Cracked walls hide the short way.' },
  { name: 'Drowned Bell', size: 35, period: 32, low: 1.4, high: 6.0, bowl: 0.3, pick: 2, plank: 2, pickups: 3,
    why: 'The tide turns every 16 seconds. At high water only shelves and cairns stay dry.' },
];

/** Palette: wet and dry sandstone, basalt, sea, chart paper and ink, a coral oilskin, an amber beacon. */
export const COLORS = {
  void: '#101315',
  sandWet: [152, 130, 97],
  sandDry: [219, 199, 156],
  wall: '#1e2327',
  wallTop: '#3e474e',
  wallEdge: '#7b8890',
  crack: '#b9ad97',
  sea: [44, 118, 126],
  seaDeep: [24, 70, 86],
  foam: '#d6e6df',
  player: '#c8553d',
  playerDark: '#6e2618',
  beacon: '#f0b545',
  chalk: '#ece6d6',
  paper: '#ece2c9',
  paperDark: '#d9cba9',
  ink: '#2e3b46',
  inkSoft: '#6b6f68',
  red: '#a93d2b',
  wood: '#8a5a32',
};

/** Hypsometric tints for the chart, height 0 (lowest, floods first) to 9 (cairn level). */
export const CHART_TINTS = [
  '#9fc2c4', '#b3cfc8', '#c7d9c6', '#d8dfc0', '#e4ddb3',
  '#e9d6a2', '#e7c98f', '#ddb57b', '#cf9f69', '#bf8a5a',
];

export const FONT_SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
export const FONT_SANS = '"Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const FONT_MONO = '"SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
