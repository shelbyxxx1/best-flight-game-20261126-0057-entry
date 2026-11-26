import { CONFIG, clamp, lerp } from './config.js';
import { onRunway } from './world.js';

export function createPlane(world) {
  return { x: CONFIG.runwayX, y: CONFIG.runwayY + CONFIG.planeHeight, z: 90, previous: null, heading: 0, pitch: 0.035, roll: 0, speed: 0, verticalSpeed: 0, throttle: .15, fuel: 100, grounded: true, stalled: false, crashed: false, landed: false, airborne: false, airbrake: false, touchTime: 0, shake: 0, dust: 0, distance: 0, groundHeight: world.terrain(CONFIG.runwayX, 90) };
}
export function stepFlight(plane, input, world, dt, time) {
  if (plane.crashed) { plane.shake *= Math.exp(-dt * 3); return { type: null }; }
  plane.previous = { x: plane.x, y: plane.y, z: plane.z };
  plane.throttle = clamp(plane.throttle + input.throttle * dt * .24 + input.wheel * .055, 0, 1);
  plane.airbrake = input.brake;
  const authority = .55 + Math.min(plane.speed / 45, .65);
  plane.roll = lerp(plane.roll, input.roll * 1.04, 1 - Math.exp(-dt * 2.6));
  const targetPitch = input.pitch * .32 + .022;
  plane.pitch = lerp(plane.pitch, targetPitch, 1 - Math.exp(-dt * 1.8 * authority));
  const gust = Math.sin(time * .74 + world.seed) * .014 + Math.sin(time * 1.7) * .007;
  if (!plane.grounded) plane.heading += (Math.sin(plane.roll) * .37 + input.yaw * .19 + gust) * dt * authority;
  else plane.heading += (input.roll * .32 + input.yaw * .5) * dt * Math.min(plane.speed / 15, 1);
  const drag = .021 * plane.speed + .00011 * plane.speed * plane.speed + (input.brake ? 5.6 : 0);
  const thrust = plane.throttle * 3.7;
  plane.speed = clamp(plane.speed + (thrust - drag - Math.sin(plane.pitch) * 3 - (plane.grounded ? .35 : 0)) * dt, 0, CONFIG.maxSpeed);
  plane.fuel = Math.max(0, plane.fuel - (CONFIG.fuelBurn * (.22 + plane.throttle)) * dt);
  plane.stalled = !plane.grounded && plane.speed < CONFIG.stallSpeed;
  const lift = Math.min(1.7, (plane.speed - 28) * .15) - 1.7;
  const targetClimb = Math.sin(plane.pitch) * plane.speed + lift - Math.abs(Math.sin(plane.roll)) * 2.5 + gust * 16;
  plane.verticalSpeed = lerp(plane.verticalSpeed, targetClimb, 1 - Math.exp(-dt * (plane.stalled ? 1.5 : .95)));
  if (plane.stalled) plane.verticalSpeed -= (CONFIG.stallSpeed - plane.speed) * .06 * dt;
  if (plane.grounded && plane.speed > 26 && plane.pitch > .07) { plane.grounded = false; plane.landed = false; plane.airborne = true; plane.verticalSpeed = 3; }
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.distance += plane.speed * dt;
  if (!plane.grounded) plane.y += plane.verticalSpeed * dt;
  plane.groundHeight = world.surface(plane.x, plane.z);
  const groundY = plane.groundHeight + CONFIG.planeHeight;
  let event = null;
  if (plane.grounded && plane.speed > 8 && groundY < plane.y - .9) { plane.grounded = false; plane.airborne = true; plane.verticalSpeed = -1; }
  if (plane.grounded && groundY > plane.y + 1.8 && plane.speed > 12) { plane.crashed = true; plane.shake = 1; event = 'crash'; }
  if (plane.y <= groundY && !plane.grounded) {
    const slope = Math.abs(world.surface(plane.x + 8, plane.z) - world.surface(plane.x - 8, plane.z)) / 16;
    const strip = onRunway(plane.x, plane.z);
    if (groundY - plane.y > 2.5 || plane.verticalSpeed < -7.5 || Math.abs(plane.roll) > .38 || plane.speed > (strip ? 47 : 31) || slope > .2 || plane.groundHeight < -80) {
      plane.crashed = true; plane.shake = 1; event = 'crash';
    } else {
      plane.grounded = true; plane.landed = true; plane.touchTime = time; plane.dust = 1; event = 'landed';
      if (strip) { plane.fuel = 100; event = 'refueled'; }
    }
  }
  if (plane.grounded) { plane.y = groundY; plane.verticalSpeed = 0; plane.roll *= Math.exp(-dt * 6); plane.pitch = Math.max(0, plane.pitch); plane.dust = Math.max(plane.dust, plane.speed / 160); }
  if (plane.fuel <= 0) { plane.crashed = true; plane.shake = .3; event = 'fuel'; }
  plane.dust *= Math.exp(-dt * 1.4); plane.shake *= Math.exp(-dt * 2.5);
  return { type: event };
}
