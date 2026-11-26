import { clamp } from './config.js';

export function createInput(canvas, action) {
  const keys = new Set();
  let mouseX = 0, mouseY = 0, mouseActive = false, wheel = 0;
  const blocked = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ControlLeft', 'ControlRight']);
  window.addEventListener('keydown', event => {
    if (blocked.has(event.code)) event.preventDefault();
    if (!keys.has(event.code)) {
      if (event.code === 'Enter') action('enter');
      if (event.code === 'KeyR') action('reset');
      if (event.code === 'KeyP' || event.code === 'Escape') action('pause');
      if (event.code === 'KeyC') action('camera');
      if (event.code === 'KeyM') action('mute');
    }
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); mouseActive = false; action('blur'); });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    mouseX = clamp((event.clientX - rect.left - rect.width / 2) / (rect.width * .37), -1, 1);
    mouseY = clamp((rect.height * .42 - (event.clientY - rect.top)) / (rect.height * .32), -1, 1);
    mouseActive = event.clientY < rect.height - 190;
  });
  canvas.addEventListener('pointerleave', () => { mouseActive = false; });
  canvas.addEventListener('wheel', event => { event.preventDefault(); wheel += event.deltaY < 0 ? 1 : -1; }, { passive: false });
  const held = (...codes) => codes.some(code => keys.has(code)) ? 1 : 0;
  return { sample() {
    const keyboard = held('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD');
    const value = { pitch: held('ArrowUp', 'KeyW') - held('ArrowDown', 'KeyS'), roll: held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'), yaw: held('KeyE') - held('KeyQ'), throttle: held('ShiftLeft', 'ShiftRight', 'KeyW') - held('ControlLeft', 'ControlRight', 'KeyS'), brake: !!held('Space'), wheel };
    if (!keyboard && mouseActive) { value.roll = Math.abs(mouseX) > .08 ? mouseX : 0; value.pitch = Math.abs(mouseY) > .1 ? mouseY * .8 : 0; }
    wheel = 0; return value;
  }, clear() { keys.clear(); mouseActive = false; } };
}
