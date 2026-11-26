export const CONFIG = Object.freeze({
  title: 'Canyon Courier', stallSpeed: 24, maxSpeed: 93, runwayX: -300,
  runwayStart: 0, runwayEnd: 1280, runwayWidth: 86, runwayY: 24,
  planeHeight: 3.7, gravity: 9.81, fuelBurn: 0.055, ringRadius: 88,
});
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const lerp = (from, to, amount) => from + (to - from) * amount;
export const smooth = (from, to, value) => { const amount = clamp((value - from) / (to - from), 0, 1); return amount * amount * (3 - 2 * amount); };
export const degrees = radians => ((radians * 180 / Math.PI) % 360 + 360) % 360;
export const angleDelta = (target, current) => Math.atan2(Math.sin(target - current), Math.cos(target - current));
