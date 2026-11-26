import { createWorld } from './world.js';
import { createPlane, stepFlight } from './flight.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createHUD } from './hud.js';
import { createMission, stepMission } from './missions.js';
import { applyShot } from './shots.js';

const parameters = new URLSearchParams(window.location.search);
const seed = Number(parameters.get('seed')) || 1;
const world = createWorld(seed);
const state = { world, plane: createPlane(world), mission: createMission('rings'), mode: 'title', camera: 'chase', time: 0, shot: null, cameraReset: true };
const canvas = document.getElementById('view');
const renderer = createRenderer(canvas, world), hud = createHUD(), audio = createAudio();
let selectedMission = 'rings';
function reset(depart = true) {
  state.plane = createPlane(world); state.mission = createMission(selectedMission); state.mode = depart ? 'playing' : 'title'; state.shot = null; state.time = 0; state.cameraReset = true;
  for (const ring of world.rings) ring.passed = false;
  input.clear(); if (depart) { state.plane.throttle = .65; audio.unlock(); }
}
function action(kind) {
  state.needsRender = true;
  if (kind === 'enter') { if (state.mode === 'title') reset(); else if (state.mode === 'paused') state.mode = 'playing'; else if (state.mode === 'complete' || state.mode === 'failed') reset(); }
  if (kind === 'reset') reset();
  if (kind === 'pause') { if (state.mode === 'playing') { state.mode = 'paused'; input.clear(); } else if (state.mode === 'paused') state.mode = 'playing'; }
  if (kind === 'blur' && state.mode === 'playing' && !state.shot) { state.mode = 'paused'; input.clear(); }
  if (kind === 'camera') { state.camera = state.camera === 'chase' ? 'cockpit' : 'chase'; state.cameraReset = true; }
  if (kind === 'mute') { const muted = audio.toggle(); document.getElementById('mute-button').innerHTML = `<kbd>M</kbd> SOUND ${muted ? 'OFF' : 'ON'}`; }
}
const input = createInput(canvas, action);
document.getElementById('start-button').addEventListener('click', () => reset());
document.getElementById('restart-button').addEventListener('click', () => reset(false));
document.getElementById('resume-button').addEventListener('click', () => action('enter'));
document.getElementById('mute-button').addEventListener('click', () => action('mute'));
document.getElementById('help-button').addEventListener('click', () => { document.getElementById('manual').hidden = false; if (state.mode === 'playing') action('pause'); });
document.getElementById('close-help').addEventListener('click', () => { document.getElementById('manual').hidden = true; });
for (const button of document.querySelectorAll('[data-mission]')) button.addEventListener('click', () => {
  selectedMission = button.dataset.mission; state.mission = createMission(selectedMission);
  state.needsRender = true;
  for (const candidate of document.querySelectorAll('[data-mission]')) candidate.classList.toggle('selected', candidate === button);
});
applyShot(state, parameters.get('shot'));
let previous = performance.now(), accumulator = 0, frames = 0;
function frame(now) {
  const elapsed = Math.min((now - previous) / 1000, .1); previous = now;
  if (!state.shot && state.mode !== 'paused') state.time += elapsed;
  const controls = input.sample();
  if (state.mode === 'playing' && !state.shot) {
    accumulator = Math.min(accumulator + elapsed, .15);
    let firstStep = true;
    while (accumulator >= 1 / 60 && state.mode === 'playing') {
      const event = stepFlight(state.plane, { ...controls, wheel: firstStep ? controls.wheel : 0 }, world, 1 / 60, state.time);
      const result = stepMission(state.mission, state.plane, world, 1 / 60, event);
      if (result === 'failed') { state.mode = 'failed'; audio.cue('crash'); }
      if (result === 'complete') { state.mode = 'complete'; audio.cue('complete'); }
      if (result === 'ring' || event.type === 'landed' || event.type === 'refueled') audio.cue('ring');
      accumulator -= 1 / 60; firstStep = false;
    }
  } else accumulator = 0;
  if (state.mode === 'failed') state.plane.shake *= Math.exp(-elapsed * 2);
  if (!state.shot || !frames || state.needsRender) { renderer.render(state, elapsed); hud.update(state); state.needsRender = false; }
  audio.update(state.plane, state.mode === 'playing'); frames++;
  document.documentElement.dataset.ready = 'true';
  requestAnimationFrame(frame);
}
window.canyonCourier = { state, reset, action, get frames() { return frames; } };
window.addEventListener('resize', () => { state.needsRender = true; });
requestAnimationFrame(frame);
