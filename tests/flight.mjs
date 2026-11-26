import assert from 'node:assert/strict';
import { createWorld, onRunway } from '../game/src/world.js';
import { createPlane, stepFlight } from '../game/src/flight.js';
import { createMission, stepMission } from '../game/src/missions.js';
import { applyShot } from '../game/src/shots.js';
import { seeded } from '../game/src/random.js';

const world = createWorld(1), twin = createWorld(1), other = createWorld(2);
const neutral = { pitch: 0, roll: 0, yaw: 0, throttle: 0, wheel: 0, brake: false };
let passed = 0;
function check(name, test) { test(); passed++; console.log(`PASS ${name}`); }
function simulate(plane, seconds, controls = neutral) { let event; for (let index = 0; index < seconds * 60; index++) event = stepFlight(plane, controls, world, 1 / 60, index / 60); return event; }

check('seeded world is reproducible and seed changes scenery', () => {
  assert.deepEqual(world.mesas, twin.mesas); assert.notDeepEqual(world.mesas, other.mesas);
  const first = seeded(42), second = seeded(42); for (let index = 0; index < 100; index++) assert.equal(first(), second());
});
check('runway and rescue landing grounds are flat', () => {
  for (let z = 0; z < 1280; z += 40) assert.equal(world.terrain(-300, z), 24);
  assert.equal(world.terrain(world.rescue.x, world.rescue.z), 28);
  assert.ok(onRunway(-300, 500)); assert.ok(!onRunway(-200, 500));
});
check('aircraft accelerates, lifts off and climbs', () => {
  const plane = createPlane(world); plane.throttle = 1;
  simulate(plane, 14); assert.ok(plane.speed > 26); assert.equal(plane.grounded, true);
  simulate(plane, 4, { ...neutral, pitch: .7 });
  assert.equal(plane.grounded, false); assert.ok(plane.y > 32); assert.ok(plane.airborne); assert.ok(!plane.crashed);
});
check('bank and rudder turn the aircraft responsively', () => {
  const plane = createPlane(world); Object.assign(plane, { y: 700, speed: 55, grounded: false, throttle: .7 });
  simulate(plane, 3, { ...neutral, roll: .7 }); assert.ok(plane.heading > .3); assert.ok(plane.roll > .5);
  const heading = plane.heading; simulate(plane, 1, { ...neutral, yaw: 1 }); assert.ok(plane.heading > heading);
});
check('low airspeed induces a stall and descent', () => {
  const plane = createPlane(world); Object.assign(plane, { y: 700, speed: 15, grounded: false, throttle: 0 });
  simulate(plane, 3); assert.ok(plane.stalled); assert.ok(plane.verticalSpeed < -2); assert.ok(plane.y < 700);
});
check('airbrake slows the aircraft', () => {
  const normal = createPlane(world); Object.assign(normal, { y: 700, speed: 60, grounded: false, throttle: .2 });
  const braking = { ...normal }; simulate(normal, 3); simulate(braking, 3, { ...neutral, brake: true }); assert.ok(braking.speed < normal.speed - 10);
});
check('gentle runway touchdown gives dust and a refuel', () => {
  const plane = createPlane(world); Object.assign(plane, { x: -300, z: 500, y: 27.71, speed: 29, verticalSpeed: -2, pitch: -.07, grounded: false, fuel: 25 });
  const event = stepFlight(plane, neutral, world, 1 / 60, 10); assert.equal(event.type, 'refueled'); assert.ok(plane.landed); assert.equal(plane.fuel, 100); assert.ok(plane.dust > .9);
});
check('hard touchdown crashes and shakes', () => {
  const plane = createPlane(world); Object.assign(plane, { x: -300, z: 500, y: 27.71, speed: 55, verticalSpeed: -15, grounded: false });
  const event = stepFlight(plane, neutral, world, 1 / 60, 10); assert.equal(event.type, 'crash'); assert.ok(plane.crashed); assert.ok(plane.shake > .8);
});
check('empty fuel ends the sortie', () => {
  const plane = createPlane(world); plane.fuel = .00001;
  assert.equal(stepFlight(plane, neutral, world, 1 / 60, 0).type, 'fuel'); assert.ok(plane.crashed);
});
check('rendered mesa walls are solid flight obstacles', () => {
  const mesa = world.mesas[0]; assert.ok(world.surface(mesa.x, mesa.z) >= mesa.y + mesa.height - .01);
  const plane = createPlane(world); Object.assign(plane, { x: mesa.x, z: mesa.z, y: mesa.y + 15, speed: 30, grounded: false, verticalSpeed: 0 });
  const event = stepFlight(plane, neutral, world, 1 / 60, 0); assert.equal(event.type, 'crash'); assert.ok(plane.crashed);
});
check('six sequential rings complete Ring Run', () => {
  const mission = createMission('rings'), plane = createPlane(world);
  for (const ring of world.rings) {
    Object.assign(plane, { ...ring, previous: { ...ring, z: ring.z - 100 }, grounded: false });
    stepMission(mission, plane, world, 1 / 60, { type: null });
  }
  assert.equal(mission.ring, 6); assert.ok(mission.complete); assert.ok(mission.score >= 2400);
});
check('delivery requires the waypoint and then a runway landing', () => {
  const mission = createMission('delivery'), plane = createPlane(world); plane.landed = true;
  stepMission(mission, plane, world, 1, { type: null }); assert.ok(!mission.complete);
  Object.assign(plane, world.delivery, { previous: null, landed: false }); stepMission(mission, plane, world, 1, { type: null }); assert.ok(mission.waypoint);
  Object.assign(plane, { x: -300, z: 500, landed: true }); stepMission(mission, plane, world, 1, { type: 'refueled' }); assert.ok(mission.complete); assert.ok(mission.score > 2000);
});
check('rescue completes only with a landing near the smoke', () => {
  const mission = createMission('rescue'), plane = createPlane(world);
  Object.assign(plane, world.rescue); stepMission(mission, plane, world, 1, { type: null }); assert.ok(!mission.complete);
  plane.landed = true; stepMission(mission, plane, world, 1, { type: 'landed' }); assert.ok(mission.complete);
});
check('shot presets are deterministic and independent of simulation', () => {
  for (const shot of ['start', 'play', 'end']) {
    const state = { world: createWorld(1), plane: createPlane(world), mission: createMission('rings'), mode: 'title' };
    assert.ok(applyShot(state, shot)); assert.equal(state.shot, shot);
    assert.equal(state.mode, shot === 'end' ? 'complete' : shot === 'play' ? 'playing' : 'title');
  }
});
console.log(`\n${passed} flight and mission checks passed.`);
