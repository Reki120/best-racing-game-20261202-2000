// input.js — keyboard (arrows/WASD) and mouse steering, plus start/restart clicks.

export function makeInput(canvas, onAction) {
  const keys = new Set();
  const input = { up: false, down: false, steer: 0, mouseSteer: null };

  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Enter' || e.code === 'Space') onAction();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseSteer = ((e.clientX - r.left) / r.width - 0.5) * 2;
  });
  canvas.addEventListener('pointerleave', () => { input.mouseSteer = null; });
  canvas.addEventListener('pointerdown', () => onAction());

  input.poll = () => {
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    if (left || right) input.steer = (right ? 1 : 0) - (left ? 1 : 0);
    else if (input.mouseSteer !== null && Math.abs(input.mouseSteer) > 0.18) input.steer = Math.max(-1, Math.min(1, input.mouseSteer * 1.6));
    else input.steer = 0;
    return input;
  };
  return input;
}
