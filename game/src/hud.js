import { degrees, angleDelta } from './config.js';
import { CONTRACTS, targetOf } from './missions.js';

export const formatTime = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export function createHUD() {
  const ids = ['alt', 'speed', 'heading', 'start-screen', 'pause-screen', 'end-screen', 'mission-tracker', 'postcard', 'mission-name', 'objective', 'score', 'timer', 'mission-count', 'nav-label', 'nav-distance', 'warning', 'flight-banner', 'flight-tip', 'result-eyebrow', 'result-title', 'result-description', 'result-stamp', 'result-score', 'result-time', 'result-fuel'];
  const elements = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  const text = (id, value) => { if (elements[id].textContent !== String(value)) elements[id].textContent = value; };
  let lastResult = '';
  return { update(state) {
    const { plane, mission, world, mode } = state;
    text('alt', String(Math.round(Math.max(0, plane.y - plane.groundHeight) * 3.281)).padStart(4, '0'));
    text('speed', String(Math.round(plane.speed * 1.944)).padStart(3, '0'));
    text('heading', `${String(Math.round(degrees(plane.heading)) % 360).padStart(3, '0')}°`);
    elements['start-screen'].hidden = mode !== 'title'; elements['pause-screen'].hidden = mode !== 'paused'; elements['end-screen'].hidden = !['complete', 'failed'].includes(mode);
    elements['mission-tracker'].hidden = !['playing', 'paused'].includes(mode); elements.postcard.hidden = mode !== 'title';
    text('mission-name', CONTRACTS[mission.kind].name); text('mission-count', `${CONTRACTS[mission.kind].number} / 03`);
    text('objective', mission.kind === 'rings' ? `RING ${String(mission.ring + 1).padStart(2, '0')} OF 06 · Fly through the gold. Keep your wings level and follow the river.` : mission.kind === 'delivery' ? mission.waypoint ? 'Cargo secured. Return to Dusty Creek and make a gentle runway landing.' : 'Fly to the cargo waypoint, then return and land at Dusty Creek.' : 'Follow the orange smoke. Touch down gently in the marked clearing.');
    text('score', `${String(mission.score).padStart(5, '0')} PTS`); text('timer', formatTime(mission.time));
    if (mode === 'title' || mode === 'complete') { text('nav-label', mode === 'title' ? 'DEPARTURE · DUSTY CREEK' : mission.kind === 'rings' ? 'CONTRACT CLEARED · THE REDROCK FRONTIER' : mission.kind === 'rescue' ? 'LANDED · HIKER RECOVERED' : 'LANDED · DUSTY CREEK'); text('nav-distance', mode === 'title' ? 'RWY 36 / READY' : mission.kind === 'rings' ? '06 / 06 BEACONS' : mission.kind === 'rescue' ? 'RESCUE COMPLETE' : 'CARGO DELIVERED'); }
    else {
      const target = targetOf(mission, world), distance = Math.hypot(plane.x - target.x, plane.z - target.z);
      const bearing = Math.atan2(target.x - plane.x, target.z - plane.z), turn = angleDelta(bearing, plane.heading);
      text('nav-label', mission.kind === 'rings' ? `NEXT BEACON · RING ${String(mission.ring + 1).padStart(2, '0')}` : mission.kind === 'rescue' ? 'SEARCH AREA · ORANGE SMOKE' : mission.waypoint ? 'RETURN · DUSTY CREEK' : 'PICKUP · RIVER OUTPOST');
      text('nav-distance', `${Math.abs(turn) < .2 ? '↑' : turn < 0 ? '↖' : '↗'} ${(distance / 1000).toFixed(2)} KM / ${Math.round(degrees(bearing))}°`);
    }
    const warning = plane.stalled ? 'STALL · LOWER THE NOSE & ADD POWER' : plane.fuel < 15 ? 'LOW FUEL · RETURN TO THE STRIP' : !plane.grounded && plane.y - plane.groundHeight < 35 && plane.verticalSpeed < -2 ? 'TERRAIN · PULL UP GENTLY' : '';
    elements.warning.hidden = !warning || mode !== 'playing'; text('warning', warning);
    elements['flight-banner'].hidden = !(mission.banner && mission.time < mission.bannerUntil && mode === 'playing') && mode !== 'failed'; text('flight-banner', mode === 'failed' ? mission.failure === 'FUEL EXHAUSTED' ? 'OUT OF FUEL' : 'CRASHED' : mission.banner);
    elements['flight-tip'].hidden = !(mode === 'playing' && plane.grounded && !plane.airborne);
    if (['complete', 'failed'].includes(mode) && lastResult !== `${mode}/${mission.score}`) {
      lastResult = `${mode}/${mission.score}`;
      text('result-eyebrow', mode === 'failed' ? 'SORTIE ENDED / THE REDROCK FRONTIER' : 'CONTRACT COMPLETE / DUSTY CREEK');
      elements['result-title'].innerHTML = mode === 'failed' ? 'THE CANYON<br>KEEPS SCORE.' : mission.kind === 'rescue' ? 'NOBODY<br>LEFT BEHIND.' : mission.kind === 'rings' ? 'THE SCENIC<br>ROUTE.' : 'PRECIOUS<br>CARGO.';
      text('result-description', mode === 'failed' ? 'Every good pilot has a story like this. Dust yourself off and take another flight.' : mission.kind === 'rescue' ? 'One hiker home safe. Some cargo is irreplaceable.' : mission.kind === 'rings' ? 'Six perfect moments. A river you will never forget.' : 'Another delivery. Another story to tell.');
      text('result-stamp', mode === 'failed' ? mission.failure === 'FUEL EXHAUSTED' ? 'OUT OF FUEL' : 'CRASHED' : mission.kind === 'rescue' ? 'RESCUED' : mission.kind === 'rings' ? 'CLEARED' : 'DELIVERED');
      text('result-score', String(mission.score).padStart(5, '0')); text('result-time', formatTime(mission.time)); text('result-fuel', `${Math.round(plane.fuel)}%`);
    }
  } };
}
