import { CONFIG } from './config.js';

export function applyShot(state, shot) {
  const { plane, world, mission } = state;
  if (!['start', 'play', 'end'].includes(shot)) return false;
  state.shot = shot; state.time = 28.4;
  if (shot === 'play') {
    const ring = world.rings[1];
    plane.x = ring.x - 125; plane.y = ring.y + 5; plane.z = ring.z - 485;
    plane.heading = Math.atan2(ring.x - plane.x, ring.z - plane.z); plane.speed = 55; plane.pitch = .028; plane.roll = -.095;
    plane.throttle = .72; plane.grounded = false; plane.airborne = true; plane.fuel = 87; plane.groundHeight = world.terrain(plane.x, plane.z);
    world.rings[0].passed = true; mission.ring = 1; mission.score = 540; mission.time = 83; state.mode = 'playing';
  } else if (shot === 'end') {
    plane.x = CONFIG.runwayX; plane.z = 480; plane.y = CONFIG.runwayY + CONFIG.planeHeight; plane.speed = 0; plane.throttle = .12; plane.fuel = 76; plane.landed = true;
    mission.kind = 'delivery'; mission.complete = true; mission.score = 2450; mission.time = 222; state.mode = 'complete';
  }
  return true;
}
