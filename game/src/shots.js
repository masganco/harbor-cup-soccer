// The screenshot scenes behind ?shot=start|play|end. Each one plays the real match
// forward from a fresh world for a fixed number of steps, steered by the same autopilot
// the world ships, so the frame is what a real match looks like and the same seed
// always gives the same frame.

import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 34;
const END_SECONDS = MATCH_SECONDS;

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title screen: show the fresh kickoff formation with the clock untouched.
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // Play the match forward. The clock pauses during goal celebrations and
  // kickoffs, so an end scene needs more wall-clock steps than MATCH_SECONDS
  // to actually reach full time.
  const limit = name === 'end' ? END_SECONDS + 120 : PLAY_SECONDS;
  let over = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, world.autopilot());
    if (events & EVENT_OVER) { over = true; break; }
  }
  const best = Math.max(world.state.scoreHome, 0);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best };
}
