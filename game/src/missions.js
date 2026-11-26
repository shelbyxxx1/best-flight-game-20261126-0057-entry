import { onRunway } from './world.js';

export const CONTRACTS = {
  rings: { name: 'The scenic route', description: 'Six rings. One river. Follow the gold.', number: '01' },
  delivery: { name: 'Precious cargo', description: 'Reach the waypoint, then return to Dusty Creek.', number: '02' },
  rescue: { name: 'Leave no one behind', description: 'Find the orange smoke. Land in the clearing.', number: '03' },
};
export function createMission(kind) { return { kind, score: 0, time: 0, ring: 0, waypoint: false, complete: false, failure: '', landingAwarded: false, banner: '', bannerUntil: 0 }; }
export function targetOf(mission, world) {
  if (mission.kind === 'rings') return world.rings[Math.min(mission.ring, world.rings.length - 1)];
  if (mission.kind === 'rescue') return world.rescue;
  return mission.waypoint ? { x: -300, y: 28, z: 700 } : world.delivery;
}
function segmentDistance(plane, point) {
  const previous = plane.previous || plane;
  const dx = plane.x - previous.x, dy = plane.y - previous.y, dz = plane.z - previous.z;
  const length = dx * dx + dy * dy + dz * dz;
  const fraction = length ? Math.max(0, Math.min(1, ((point.x - previous.x) * dx + (point.y - previous.y) * dy + (point.z - previous.z) * dz) / length)) : 0;
  return Math.hypot(point.x - previous.x - dx * fraction, point.y - previous.y - dy * fraction, point.z - previous.z - dz * fraction);
}
export function stepMission(mission, plane, world, dt, event) {
  mission.time += dt;
  if (event.type === 'crash' || event.type === 'fuel') { mission.failure = event.type === 'fuel' ? 'FUEL EXHAUSTED' : 'HARD LANDING'; return 'failed'; }
  if (event.type === 'landed' || event.type === 'refueled') {
    mission.banner = event.type === 'refueled' ? 'LANDED · REFUELED' : 'LANDED'; mission.bannerUntil = mission.time + 3;
    if (!mission.landingAwarded && event.type === 'refueled') { mission.score += 500; mission.landingAwarded = true; }
  }
  if (mission.kind === 'rings') {
    const ring = world.rings[mission.ring];
    if (ring && !plane.grounded && segmentDistance(plane, ring) < ring.radius - 7) {
      ring.passed = true; mission.ring++; mission.score += 400 + Math.max(0, Math.round(150 - mission.time / 6));
      mission.banner = `${String(mission.ring).padStart(2, '0')} / 06 · NICE FLYING`; mission.bannerUntil = mission.time + 2;
      if (mission.ring === world.rings.length) mission.complete = true;
      return mission.complete ? 'complete' : 'ring';
    }
  } else if (mission.kind === 'delivery') {
    if (!mission.waypoint && segmentDistance(plane, world.delivery) < 180) { mission.waypoint = true; mission.score += 700; mission.banner = 'CARGO COLLECTED · RETURN TO STRIP'; mission.bannerUntil = mission.time + 4; return 'ring'; }
    if (mission.waypoint && plane.landed && onRunway(plane.x, plane.z)) { mission.score += 1700; mission.complete = true; }
  } else if (plane.landed && Math.hypot(plane.x - world.rescue.x, plane.z - world.rescue.z) < 125) { mission.score += 2400; mission.complete = true; }
  if (mission.complete) { mission.score += Math.round(plane.fuel * 5); return 'complete'; }
  return null;
}
