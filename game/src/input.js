// Keyboard and mouse. Keys map to actions; held direction keys repeat steps; the mouse reports
// canvas coordinates in the 1280 x 720 logical space whatever the page's size.
import { SCREEN } from './config.js';

const DIRECTION_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

const ACTION_KEYS = {
  Enter: 'advance', Space: 'advance', KeyQ: 'pick', KeyE: 'plank', KeyR: 'restart', Escape: 'pause', KeyP: 'pause', KeyM: 'mute',
};

/**
 * Wires the canvas. handlers: { action(name), move(dx, dy), click(x, y, button), hover(x, y) }.
 * Returns heldDirection(): the most recent direction key still down, or null.
 */
export function bindInput(canvas, handlers) {
  const held = [];
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SCREEN.width, ((e.clientY - r.top) / r.height) * SCREEN.height];
  };
  window.addEventListener('keydown', (e) => {
    const dir = DIRECTION_KEYS[e.code];
    if (dir) {
      e.preventDefault();
      if (!e.repeat) {
        if (!held.includes(e.code)) held.push(e.code);
        handlers.move(dir[0], dir[1]);
      }
      return;
    }
    const action = ACTION_KEYS[e.code];
    if (action && !e.repeat) {
      e.preventDefault();
      handlers.action(action);
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = held.indexOf(e.code);
    if (k >= 0) held.splice(k, 1);
  });
  window.addEventListener('blur', () => { held.length = 0; });
  canvas.addEventListener('mousedown', (e) => {
    const [x, y] = toCanvas(e);
    handlers.click(x, y, e.button);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousemove', (e) => {
    const [x, y] = toCanvas(e);
    handlers.hover(x, y);
  });
  canvas.addEventListener('mouseleave', () => handlers.hover(-1, -1));
  return () => (held.length > 0 ? DIRECTION_KEYS[held[held.length - 1]] : null);
}
