// Keyboard and pointer input. Held keys give a steering direction; one-shot presses
// (start, shoot, pass, pause) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse gives a pass
// target: clicking the pitch passes toward that point.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  function down(event) {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)
      || SPRINT.has(event.code)) {
      keys.add(event.code);
      event.preventDefault();
      return;
    }
    if (SHOOT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
      event.preventDefault();
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
      event.preventDefault();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  }

  function up(event) {
    keys.delete(event.code);
  }

  function pointer(event) {
    const rect = target.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
    };
    actions |= ACTION_PASS;
  }

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  target.addEventListener('pointerdown', pointer);

  return {
    /** Normalised steering direction from the held movement keys. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        if (LEFT.has(code)) x -= 1;
        if (RIGHT.has(code)) x += 1;
        if (UP.has(code)) y -= 1;
        if (DOWN.has(code)) y += 1;
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprinting() {
      for (const code of keys) if (SPRINT.has(code)) return true;
      return false;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
