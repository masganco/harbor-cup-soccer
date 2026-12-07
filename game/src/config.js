// Harbor Cup — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch itself, inside the scoreboard bar and the crowd ring. */
export const PITCH = { x: 70, y: 110, width: 1140, height: 540 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match, in real seconds. */
export const MATCH_SECONDS = 90;

/** Goal mouth: centred on each end line, this tall. */
export const GOAL = { halfHeight: 70, depth: 26 };

export const BALL = {
  radius: 10,
  friction: 0.985,
  maxSpeed: 980,
  dribbleSpeed: 300,
  passSpeed: 560,
  shootSpeed: 720,
  controlRadius: 26,
};

export const PLAYER = {
  radius: 17,
  walkSpeed: 235,
  sprintSpeed: 320,
  dribbleSpeed: 235,
  aiSpeed: 225,
  keeperSpeed: 250,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 32,
  walkRegen: 16,
  idleRegen: 24,
  tiredBelow: 20,
  tiredFactor: 0.72,
};

/** How long, in seconds, a goal celebration freezes play before the next kick-off. */
export const CELEBRATION = 2.2;

/** Seconds a tackled carrier keeps the ball glued before a steal can happen again. */
export const STEAL_COOLDOWN = 0.9;

export const TEAMS = {
  home: { name: 'Harbor Foxes', short: 'FOX', color: '#e5534b', dark: '#a8322c', attack: 1 },
  away: { name: 'Cinder Wolves', short: 'WOLF', color: '#4f8ef7', dark: '#2f5cb8', attack: -1 },
};

export const PALETTE = {
  backdrop: '#0d1a12',
  grassA: '#2f8f4e',
  grassB: '#2a8448',
  line: '#e8f2e8',
  panel: '#12291b',
  panelEdge: '#1e4a30',
  text: '#f2f6f2',
  muted: '#9db8a5',
  gold: '#f2c94c',
  ball: '#f8f8f2',
  crowdA: '#e5534b',
  crowdB: '#4f8ef7',
  crowdC: '#f2c94c',
  crowdD: '#e8e8e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (most goals scored in a match) is kept between visits. */
export const BEST_KEY = 'harbor-cup.best-goals';
