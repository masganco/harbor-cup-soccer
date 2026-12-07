// The match itself: players, ball, goals, stamina and the clock. Top-down 3v3 on a
// fixed pitch. Home (Harbor Foxes) attacks right, away (Cinder Wolves) attacks left.
// The user controls the home striker; everyone else is simple, readable AI: chase the
// ball when closest, hold a defensive shape otherwise, and the keeper guards the mouth.

import { BALL, CELEBRATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, STAMINA, STEAL_COOLDOWN, STEP, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;

const HOME = 'home';
const AWAY = 'away';

/** Base spots for kick-off, as fractions of the pitch, facing right (home). */
const SPOTS = [
  { x: 0.58, y: 0.50 }, // striker
  { x: 0.38, y: 0.32 }, // midfielder
  { x: 0.10, y: 0.50 }, // keeper
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, role, index) {
  return {
    team, role, index,
    x: 0, y: 0, vx: 0, vy: 0,
    stamina: STAMINA.max,
    stealAt: 0,
    passAt: 0,
    face: team === HOME ? 1 : -1,
  };
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0 },
    carrier: -1,
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    celebrate: 0,
    lastGoal: null,
    crowd: 0,
    time: 0,
    graceUntil: 0,
  };
  for (let i = 0; i < 3; i += 1) state.players.push(makePlayer(HOME, i, i));
  for (let i = 0; i < 3; i += 1) state.players.push(makePlayer(AWAY, i, i + 3));
  // players[] is indexed by player index, so players[carrier] is always the carrier.

  function placeForKickoff(kickoffTeam) {
    const cx = PITCH.x + PITCH.width / 2;
    const cy = PITCH.y + PITCH.height / 2;
    for (const p of state.players) {
      const spot = SPOTS[p.role];
      const fx = p.team === HOME ? spot.x : 1 - spot.x;
      p.x = PITCH.x + PITCH.width * fx;
      p.y = PITCH.y + PITCH.height * spot.y;
      p.vx = 0;
      p.vy = 0;
      p.face = p.team === HOME ? 1 : -1;
    }
    const striker = state.players.find((p) => p.team === kickoffTeam && p.role === 0);
    state.ball.x = cx;
    state.ball.y = cy;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.carrier = striker.index;
    striker.x = cx - (kickoffTeam === HOME ? 24 : -24);
    striker.y = cy;
    // A kick-off is protected: the receiving striker gets time to play out.
    state.graceUntil = state.time + 2.0;
    state.phase = 'play';
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.lastGoal = null;
    state.crowd = 0;
    state.time = 0;
    state.celebrate = 0;
    for (const p of state.players) p.stamina = STAMINA.max;
    placeForKickoff(HOME);
  }

  function goalCentreY() {
    return PITCH.y + PITCH.height / 2;
  }

  function attackGoalX(team) {
    return team === HOME ? PITCH.x + PITCH.width : PITCH.x;
  }

  function ownGoalX(team) {
    return team === HOME ? PITCH.x : PITCH.x + PITCH.width;
  }

  function movePlayer(p, dir, speed, dt) {
    p.vx = dir.x * speed;
    p.vy = dir.y * speed;
    p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
    if (dir.x !== 0) p.face = dir.x > 0 ? 1 : -1;
  }

  function staminaFor(p, sprinting, moving, dt) {
    if (sprinting && moving) p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
    else p.stamina = Math.min(STAMINA.max, p.stamina + (moving ? STAMINA.walkRegen : STAMINA.idleRegen) * dt);
    return p.stamina < STAMINA.tiredBelow ? STAMINA.tiredFactor : 1;
  }

  /** Where a player of `team` should stand when the ball is elsewhere. */
  function shapeSpot(p) {
    const ball = state.ball;
    const attack = TEAMS[p.team].attack;
    const base = SPOTS[p.role];
    const fx = p.team === HOME ? base.x : 1 - base.x;
    let x = PITCH.x + PITCH.width * fx;
    let y = PITCH.y + PITCH.height * base.y;
    if (p.role === 2) {
      // Keeper: shuffle along the mouth, tracking halfway between the ball and the
      // centre, so he is never exactly on a shot's line.
      x = ownGoalX(p.team) + attack * -1 * 34;
      y = clamp(goalCentreY() + (ball.y - goalCentreY()) * 0.5, goalCentreY() - 60, goalCentreY() + 60);
      return { x, y };
    }
    // Shift the shape toward the ball, so the team presses as a unit.
    const pull = p.role === 0 ? 0.30 : 0.16;
    x += (ball.x - x) * pull;
    y += (ball.y - y) * pull * 0.7;
    return { x, y };
  }

  function steerToward(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return { x: 0, y: 0 };
    return movePlayer(p, { x: dx / d, y: dy / d }, speed, dt);
  }

  function nearestToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (team && p.team !== team) continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return { player: best, distance: bestD };
  }

  function kickBall(from, tx, ty, speed, rise) {
    const dx = tx - from.x;
    const dy = ty - from.y;
    const d = Math.hypot(dx, dy) || 1;
    // The ball leaves from the kicker's foot in the direction of the kick, never from
    // the side he happens to face: otherwise a pass behind him starts on top of him
    // and he re-traps his own pass a step later.
    state.ball.x = from.x + (dx / d) * (PLAYER.radius + BALL.radius - 2);
    state.ball.y = from.y + (dy / d) * (PLAYER.radius + BALL.radius - 2);
    state.ball.vx = (dx / d) * speed;
    state.ball.vy = (dy / d) * speed;
    state.ball.vz = rise;
    state.carrier = -1;
  }

  function shoot(p) {
    const cy = goalCentreY();
    // Aim for a corner, away from the keeper in the middle of the mouth.
    const gy = cy + (state.ball.y >= cy ? 48 : -48);
    kickBall(p, attackGoalX(p.team), gy, BALL.shootSpeed, 210);
  }

  function pass(p, target) {
    let mate = null;
    let mateD = Infinity;
    for (const q of state.players) {
      if (q.team !== p.team || q.index === p.index) continue;
      // A marked teammate is a bad pass: prefer one with no opponent nearby.
      let marked = false;
      for (const r of state.players) {
        if (r.team !== p.team && dist(r.x, r.y, q.x, q.y) < 45) { marked = true; break; }
      }
      if (marked) continue;
      // Never pass backwards to the keeper while a forward option exists.
      const ahead = (q.x - p.x) * TEAMS[p.team].attack;
      if (q.role === 2 && ahead < 0) continue;
      let d = dist(q.x, q.y, p.x, p.y);
      if (target) {
        // Favour the teammate nearest the clicked point.
        d = dist(q.x, q.y, target.x, target.y) * 2 + dist(q.x, q.y, p.x, p.y);
      } else {
        // Favour teammates ahead of the ball, toward the goal we attack.
        d += ahead < 0 ? 400 : 0;
      }
      if (d < mateD) { mateD = d; mate = q; }
    }
    if (!mate) {
      // Everyone is marked: pass to the closest teammate anyway.
      for (const q of state.players) {
        if (q.team !== p.team || q.index === p.index) continue;
        const d = dist(q.x, q.y, p.x, p.y);
        if (d < mateD) { mateD = d; mate = q; }
      }
    }
    if (!mate) return;
    kickBall(p, mate.x, mate.y, BALL.passSpeed, 0);
  }

  /** AI for one player. Returns nothing; moves the player and may shoot or pass. */
  function aiMove(p, dt) {
    const ball = state.ball;
    const carrier = state.carrier >= 0 ? state.players[state.carrier] : null;
    if (p.role === 2) {
      // Keeper with the ball clears it upfield at once — never dwell on it. The
      // clearance goes wide to a flank, not through the crowd in front of the goal.
      if (state.carrier === p.index) {
        const cy = goalCentreY();
        const flankY = state.ball.y > cy ? PITCH.y + 70 : PITCH.y + PITCH.height - 70;
        const clearX = p.team === HOME
          ? PITCH.x + PITCH.width * 0.72
          : PITCH.x + PITCH.width * 0.28;
        kickBall(p, clearX, flankY, BALL.passSpeed, 0);
        return;
      }
      // Keeper: guard the mouth, rush out only when the ball is close and loose,
      // and cut across to meet a shot flying at the goal.
      const spot = shapeSpot(p);
      const goalX = ownGoalX(p.team);
      const flyingAtMe = state.carrier < 0
        && Math.hypot(ball.vx, ball.vy) > 300
        && Math.sign(ball.vx) === -TEAMS[p.team].attack
        && Math.abs(ball.x - goalX) < 300;
      if (flyingAtMe) {
        const t = (goalX - ball.x) / (ball.vx || 1);
        const meetY = clamp(ball.y + ball.vy * Math.max(0, t), goalCentreY() - 70, goalCentreY() + 70);
        steerToward(p, goalX + TEAMS[p.team].attack * 24, meetY, PLAYER.keeperSpeed, dt);
      } else if (state.carrier < 0 && dist(ball.x, ball.y, ownGoalX(p.team), goalCentreY()) < 190) {
        steerToward(p, ball.x, ball.y, PLAYER.keeperSpeed, dt);
      } else {
        steerToward(p, spot.x, spot.y, PLAYER.keeperSpeed, dt);
      }
      return;
    }
    if (carrier && carrier.team === p.team) {
      if (carrier.index === p.index) {
        // I have the ball: pass when a defender is breathing down my neck and a
        // teammate is open; otherwise drive at goal and shoot when in range.
        // A pass has a short cooldown, so two teammates cannot ping-pong the ball
        // back and forth without ever advancing.
        let presserD = Infinity;
        for (const q of state.players) {
          if (q.team === p.team) continue;
          presserD = Math.min(presserD, dist(q.x, q.y, p.x, p.y));
        }
        const mate = state.players.find((q) => q.team === p.team && q.index !== p.index
          && dist(q.x, q.y, ball.x, ball.y) > 120);
        if (presserD < 70 && mate && state.time - p.passAt > 1.2) {
          p.passAt = state.time;
          pass(p, null);
          return;
        }
        const gx = attackGoalX(p.team);
        const dGoal = dist(p.x, p.y, gx, goalCentreY());
        if (dGoal < 330) {
          shoot(p);
          return;
        }
        const dir = { x: gx > p.x ? 1 : -1, y: clamp((goalCentreY() - p.y) / 200, -1, 1) };
        const len = Math.hypot(dir.x, dir.y) || 1;
        movePlayer(p, { x: dir.x / len, y: dir.y / len }, BALL.dribbleSpeed, dt);
        return;
      }
      // Teammate has it: push up into space ahead of the ball.
      const spot = shapeSpot(p);
      steerToward(p, spot.x + TEAMS[p.team].attack * 60, spot.y, PLAYER.aiSpeed, dt);
      return;
    }
    if (!carrier) {
      const near = nearestToBall(p.team);
      if (near.player === p) steerToward(p, ball.x, ball.y, PLAYER.aiSpeed, dt);
      else {
        const spot = shapeSpot(p);
        steerToward(p, spot.x, spot.y, PLAYER.aiSpeed, dt);
      }
      return;
    }
    // Opponents have it: closest presses the carrier, the other cuts the passing lane.
    const near = nearestToBall(p.team);
    if (near.player === p) steerToward(p, carrier.x, carrier.y, PLAYER.aiSpeed, dt);
    else {
      const gx = attackGoalX(carrier.team);
      steerToward(p, (carrier.x + gx) / 2, (carrier.y + goalCentreY()) / 2, PLAYER.aiSpeed, dt);
    }
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (state.carrier >= 0) {
      const c = state.players[state.carrier];
      ball.x = c.x + c.face * (PLAYER.radius + BALL.radius - 2);
      ball.y = c.y;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      ball.vz = 0;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= 520 * dt;
      ball.z = Math.max(0, ball.z + ball.vz * dt);
    }
    ball.vx *= BALL.friction;
    ball.vy *= BALL.friction;
    if (Math.hypot(ball.vx, ball.vy) < 8) { ball.vx = 0; ball.vy = 0; }

    const top = PITCH.y + BALL.radius;
    const bottom = PITCH.y + PITCH.height - BALL.radius;
    if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy); }
    if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy); }

    const cy = goalCentreY();
    const inMouth = Math.abs(ball.y - cy) < GOAL.halfHeight;
    const left = PITCH.x - GOAL.depth;
    const right = PITCH.x + PITCH.width + GOAL.depth;
    if (ball.x < PITCH.x + BALL.radius && !inMouth) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx); }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius && !inMouth) { ball.x = PITCH.x + PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx); }
    if (ball.x < left) return -1; // crossed the home goal line: away scores
    if (ball.x > right) return 1; // crossed the away goal line: home scores
    return 0;
  }

  function step(dt, user) {
    state.time += dt;
    if (state.phase === 'celebrate') {
      state.celebrate -= dt;
      state.crowd = Math.max(state.crowd, 0.9);
      if (state.celebrate <= 0) placeForKickoff(state.lastGoal === HOME ? AWAY : HOME);
      return 0;
    }
    if (state.phase !== 'play') return 0;

    state.clock -= dt;
    state.crowd = Math.max(0, state.crowd - dt * 0.25);
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      return EVENT_OVER;
    }

    const userPlayer = state.players[0];
    // --- user striker ---
    {
      const dir = user.dir || { x: 0, y: 0 };
      const moving = dir.x !== 0 || dir.y !== 0;
      const factor = staminaFor(userPlayer, user.sprint, moving, dt);
      let speed = (user.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * factor;
      if (state.carrier === 0) speed = BALL.dribbleSpeed * factor;
      movePlayer(userPlayer, dir, speed, dt);
      if (user.shoot && state.carrier === 0) shoot(userPlayer);
      else if (user.pass && state.carrier === 0) pass(userPlayer, user.target || null);
    }

    // --- everyone else ---
    for (const p of state.players) {
      if (p.index === 0) continue;
      staminaFor(p, false, true, dt);
      aiMove(p, dt);
    }

    // --- tackles: a defender close to the carrier can win the ball ---
    // A fresh carrier gets a short grace period, so a tackle is a press, not a magnet.
    if (state.carrier >= 0 && state.time >= state.graceUntil) {
      const carrier = state.players[state.carrier];
      for (const p of state.players) {
        if (p.team === carrier.team) continue;
        if (state.time - p.stealAt < STEAL_COOLDOWN) continue;
        if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.radius + 9) {
          state.carrier = p.index;
          p.stealAt = state.time;
          state.graceUntil = state.time + 1.0;
          break;
        }
      }
    }

    // --- loose ball pickup: a fast-moving ball is harder to trap ---
    // A shot at full pace is nearly untrappable; a pass can still be taken.
    if (state.carrier < 0) {
      const speed = Math.hypot(state.ball.vx, state.ball.vy);
      const reach = speed > 600 ? 12 : speed > 350 ? 14 : BALL.controlRadius;
      const near = nearestToBall(null);
      if (near.distance < reach) {
        state.carrier = near.player.index;
        state.graceUntil = state.time + 1.0;
      }
    }

    const goal = stepBall(dt);
    if (goal !== 0) {
      if (goal === 1) { state.scoreHome += 1; state.lastGoal = HOME; }
      else { state.scoreAway += 1; state.lastGoal = AWAY; }
      state.phase = 'celebrate';
      state.celebrate = CELEBRATION;
      state.crowd = 1;
      state.carrier = -1;
      return EVENT_GOAL;
    }
    return 0;
  }

  reset();

  return {
    state,
    reset,
    step,
    /** Simple autopilot for the user striker, used to stage screenshots. */
    autopilot() {
      const me = state.players[0];
      const ball = state.ball;
      const gx = attackGoalX(HOME);
      const dGoal = dist(me.x, me.y, gx, goalCentreY());
      if (state.carrier === 0) {
        if (dGoal < 330) return { dir: { x: 0, y: 0 }, sprint: false, shoot: true, pass: false, target: null };
        const dx = gx - me.x;
        const dy = goalCentreY() - me.y;
        const len = Math.hypot(dx, dy) || 1;
        return { dir: { x: dx / len, y: dy / len }, sprint: dGoal > 420, shoot: false, pass: false, target: null };
      }
      const dx = ball.x - me.x;
      const dy = ball.y - me.y;
      const len = Math.hypot(dx, dy) || 1;
      return { dir: { x: dx / len, y: dy / len }, sprint: true, shoot: false, pass: false, target: null };
    },
  };
}
