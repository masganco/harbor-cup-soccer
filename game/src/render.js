// Everything the eye sees: the pitch, the crowd ring, the players, the ball, the
// scoreboard and the overlays. The renderer only draws; it never changes the world.

import { BALL, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const CROWD = [];
for (let i = 0; i < 220; i += 1) {
  const side = i % 4;
  CROWD.push({
    side,
    t: (i * 37) % 100 / 100,
    color: [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD][i % 4],
    jump: ((i * 13) % 10) / 10,
  });
}

function clockText(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(left / 60);
  const s = left % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawCrowd(excitement, time) {
    for (const fan of CROWD) {
      let x;
      let y;
      if (fan.side === 0) { x = PITCH.x + fan.t * PITCH.width; y = 78; }
      else if (fan.side === 1) { x = PITCH.x + fan.t * PITCH.width; y = PITCH.y + PITCH.height + 26; }
      else if (fan.side === 2) { x = 34; y = PITCH.y + fan.t * PITCH.height; }
      else { x = PITCH.x + PITCH.width + 36; y = PITCH.y + fan.t * PITCH.height; }
      const bounce = excitement > 0.3 ? Math.abs(Math.sin(time * 9 + fan.jump * 6)) * 9 * excitement : 0;
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(x, y - bounce, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mown stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(PITCH.x, PITCH.y + PITCH.height / 2 - 130, 150, 260);
    ctx.strokeRect(PITCH.x + PITCH.width - 150, PITCH.y + PITCH.height / 2 - 130, 150, 260);
    ctx.strokeRect(PITCH.x, PITCH.y + PITCH.height / 2 - 70, 60, 140);
    ctx.strokeRect(PITCH.x + PITCH.width - 60, PITCH.y + PITCH.height / 2 - 70, 60, 140);
    // Goals, drawn as nets behind the line.
    for (const end of [0, 1]) {
      const gx = end === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = end === 0 ? -1 : 1;
      const cy = PITCH.y + PITCH.height / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(gx + (dir < 0 ? -GOAL.depth : 0), cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(gx + (dir < 0 ? -GOAL.depth : 0), cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (dir * GOAL.depth * i) / 4, cy - GOAL.halfHeight);
        ctx.lineTo(gx + (dir * GOAL.depth * i) / 4, cy + GOAL.halfHeight);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(p, isUser, time) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER.radius * 0.85, PLAYER.radius * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.role + 1), p.x, p.y + 1);
    if (isUser) {
      // The ring that marks the player you control.
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
      ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26);
      ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBall(ball) {
    // Shadow on the grass, then the ball itself, lifted by its height.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.8, BALL.radius * 0.9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.55;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x - 3, by - 2, 3, 0, Math.PI * 2);
    ctx.arc(ball.x + 4, by + 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    const y = 18;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 70, y, 1140, 64, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Home side.
    ctx.fillStyle = TEAMS.home.color;
    ctx.beginPath();
    ctx.arc(150, y + 32, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS.home.name, 178, y + 32);
    // Score, big in the middle.
    ctx.textAlign = 'center';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${state.scoreHome}  -  ${state.scoreAway}`, 640, y + 30);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(clockText(state.clock), 640, y + 56);
    // Away side.
    ctx.fillStyle = TEAMS.away.color;
    ctx.beginPath();
    ctx.arc(1130, y + 32, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS.away.name, 1102, y + 32);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText('HARBOR CUP  ·  3v3  ·  90 SECONDS', 640, y + 10);
  }

  function drawStamina(state) {
    const me = state.players[0];
    const x = 70;
    const y = 668;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x, y, 300, 22, 8);
    ctx.fill();
    const w = 292 * (me.stamina / 100);
    ctx.fillStyle = me.stamina < 20 ? '#e5534b' : PALETTE.gold;
    roundRect(ctx, x + 4, y + 4, Math.max(0, w), 14, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT  (SHIFT)', x + 310, y + 11);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('Move WASD / Arrows  ·  Space shoot  ·  X / click pass  ·  P pause', 1210, y + 11);
  }

  function drawBanner(text, sub, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 300, FIELD.width, 120);
    ctx.fillStyle = color;
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 640, 348);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    ctx.fillText(sub, 640, 392);
  }

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6,18,11,0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText(title, 640, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `24px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, 640, 340 + i * 38));
  }

  function draw(state, screen, best, time) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawCrowd(state.crowd, time);
    drawPitch();
    for (const p of state.players) drawPlayer(p, p.index === 0, time);
    drawBall(state.ball);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawStamina(state);

    if (state.phase === 'celebrate' && state.lastGoal) {
      const team = TEAMS[state.lastGoal];
      drawBanner('GOAL!', `${team.name} score — ${state.scoreHome} : ${state.scoreAway}`, team.color);
    }
    if (screen === SCREEN_TITLE) {
      drawOverlay('HARBOR CUP', [
        'Harbor Foxes  vs  Cinder Wolves  —  3v3 street soccer',
        'Dribble, pass and shoot. Sprint drains stamina — spend it wisely.',
        'First to the most goals in 90 seconds wins the cup.',
        'Press ENTER or click to kick off',
        best > 0 ? `Best match: ${best} goals` : 'Your first match awaits',
      ], PALETTE.gold);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['Press P or ENTER to keep playing'], PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      const won = state.scoreHome > state.scoreAway;
      const drew = state.scoreHome === state.scoreAway;
      drawOverlay(
        won ? 'FOXES WIN THE CUP!' : drew ? 'DRAW!' : 'WOLVES TAKE IT',
        [
          `Final score  ${TEAMS.home.short} ${state.scoreHome} — ${state.scoreAway} ${TEAMS.away.short}`,
          won ? 'The Harbor Cup is yours. The crowd is still singing.' : drew ? 'Dead level after 90 seconds. Run it back.' : 'The Wolves were sharper today. Run it back.',
          best > 0 ? `Best match: ${best} goals` : '',
          'Press ENTER or click to play again',
        ].filter(Boolean),
        won ? PALETTE.gold : PALETTE.text,
      );
    }
  }

  return { draw };
}
