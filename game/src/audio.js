import { seeded } from './random.js';

export function createAudio() {
  let context, engine, harmonic, engineGain, windGain, filter, master, muted = false;
  function unlock() {
    if (context) { context.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context = new Audio(); master = context.createGain(); master.gain.value = muted ? 0 : .24; master.connect(context.destination);
    engineGain = context.createGain(); engineGain.gain.value = 0;
    filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 400;
    engine = context.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 45;
    harmonic = context.createOscillator(); harmonic.type = 'triangle'; harmonic.frequency.value = 90;
    engine.connect(filter); harmonic.connect(filter); filter.connect(engineGain); engineGain.connect(master); engine.start(); harmonic.start();
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate), channel = noise.getChannelData(0), random = seeded(1978);
    for (let index = 0; index < channel.length; index++) channel[index] = random() * 2 - 1;
    const source = context.createBufferSource(); source.buffer = noise; source.loop = true;
    const windFilter = context.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 900;
    windGain = context.createGain(); windGain.gain.value = 0; source.connect(windFilter); windFilter.connect(windGain); windGain.connect(master); source.start();
    context.resume();
  }
  return { unlock, toggle() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : .24, context.currentTime, .08); return muted; },
    update(plane, active) { if (!context) return; const time = context.currentTime; engine.frequency.setTargetAtTime(35 + plane.throttle * 63, time, .15); harmonic.frequency.setTargetAtTime(70 + plane.throttle * 126, time, .15); filter.frequency.setTargetAtTime(160 + plane.throttle * 650, time, .15); engineGain.gain.setTargetAtTime(active && !plane.crashed ? .14 + plane.throttle * .2 : 0, time, .2); windGain.gain.setTargetAtTime(active ? .025 + plane.speed / 350 : .008, time, .2); },
    cue(type) { if (!context || muted) return; const oscillator = context.createOscillator(), gain = context.createGain(); oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(type === 'crash' ? 85 : 630, context.currentTime); oscillator.frequency.exponentialRampToValueAtTime(type === 'crash' ? 30 : 950, context.currentTime + .22); gain.gain.setValueAtTime(.2, context.currentTime); gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .5); oscillator.connect(gain); gain.connect(master); oscillator.start(); oscillator.stop(context.currentTime + .5); },
  };
}
