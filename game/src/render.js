import { CONFIG, clamp, lerp, angleDelta, degrees } from './config.js';
import { seeded } from './random.js';
import { targetOf } from './missions.js';

const TAU = Math.PI * 2;
const point = (x, y, z) => ({ x, y, z });
function path(context, points, close = true) {
  context.beginPath(); points.forEach((vertex, index) => index ? context.lineTo(vertex.x, vertex.y) : context.moveTo(vertex.x, vertex.y)); if (close) context.closePath();
}
function polygon(context, points, color, stroke) { path(context, points); context.fillStyle = color; context.fill(); if (stroke) { context.strokeStyle = stroke; context.stroke(); } }
function line(context, points, color, width = 1) { path(context, points, false); context.strokeStyle = color; context.lineWidth = width; context.stroke(); }
function blend(first, second, amount) { return `rgb(${first.map((value, index) => Math.round(lerp(value, second[index], amount))).join(',')})`; }
function label(context, text, x, y, size, color, align = 'center', font = 'Arial') { context.font = `${size}px ${font}`; context.textAlign = align; context.fillStyle = color; context.fillText(text, x, y); }

export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d', { alpha: false });
  let camera = null, project, cameraPoint, screenCenter = 640, faces = [], groundFaces = [];
  const heights = new Map();
  const random = seeded(world.seed + 41);
  const ridge = Array.from({ length: 4 }, (_, layer) => Array.from({ length: 66 }, (_, index) => ({ x: index * 32 - 300, y: random() * (20 + layer * 13), mesa: random() > .57 })));
  const cached = (x, z) => {
    const key = `${x},${z}`;
    if (!heights.has(key)) heights.set(key, world.terrain(x, z));
    return heights.get(key);
  };
  function face(vertices, color, haze = true) {
    const view = vertices.map(vertex => cameraPoint(vertex)), clipped = [];
    for (let index = 0; index < view.length; index++) {
      const previous = view[(index + view.length - 1) % view.length], current = view[index];
      if ((previous.depth >= 12) !== (current.depth >= 12)) {
        const amount = (12 - previous.depth) / (current.depth - previous.depth);
        clipped.push({ across: lerp(previous.across, current.across, amount), up: lerp(previous.up, current.up, amount), depth: 12 });
      }
      if (current.depth >= 12) clipped.push(current);
    }
    if (clipped.length < 3) return;
    const projected = clipped.map(vertex => ({ x: screenCenter + vertex.across * 690 / vertex.depth, y: 292 - vertex.up * 690 / vertex.depth, depth: vertex.depth }));
    if (projected.every(vertex => vertex.x < -100) || projected.every(vertex => vertex.x > 1380) || projected.every(vertex => vertex.y > 790) || projected.every(vertex => vertex.y < -150)) return;
    const depth = projected.reduce((sum, vertex) => sum + vertex.depth, 0) / projected.length;
    faces.push({ vertices: projected, color: Array.isArray(color) ? blend(color, [196, 145, 122], haze ? clamp((depth - 500) / 10000, 0, .7) : 0) : color, depth });
  }
  function groundQuad(x1, z1, x2, z2, height, color) { const count = faces.length; face([point(x1, height, z1), point(x2, height, z1), point(x2, height, z2), point(x1, height, z2)], color); if (faces.length > count) groundFaces.push({ ...faces.pop(), height }); }
  function sky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, 500); gradient.addColorStop(0, '#a7b9b1'); gradient.addColorStop(.36, '#dfbaa1'); gradient.addColorStop(.68, '#f5d1a0'); gradient.addColorStop(1, '#c88e72'); context.fillStyle = gradient; context.fillRect(0, 0, 1280, 800);
    const sunX = 1040 - Math.sin(camera.heading * .45) * 350, sunY = 169 + camera.pitch * 360;
    const glow = context.createRadialGradient(sunX, sunY, 15, sunX, sunY, 260); glow.addColorStop(0, '#fff2c666'); glow.addColorStop(.35, '#ffdda12a'); glow.addColorStop(1, '#ffdda100'); context.fillStyle = glow; context.fillRect(0, 0, 1280, 480);
    context.fillStyle = '#ffe4aa'; context.beginPath(); context.arc(sunX, sunY, 38, 0, TAU); context.fill();
    for (let layer = 0; layer < 4; layer++) {
      const baseline = 275 + layer * 25 + camera.pitch * 350;
      const offset = Math.sin(camera.heading) * (75 + layer * 25) + state.plane.x * .002 * layer;
      const points = [{ x: -50, y: 700 }];
      ridge[layer].forEach((vertex, index) => {
        const x = vertex.x - offset, y = baseline - vertex.y;
        if (vertex.mesa) points.push({ x: x - 12, y: y + 17 }, { x: x - 4, y }, { x: x + 23, y }, { x: x + 30, y: y + 17 });
        else points.push({ x, y: y + (index % 3) * 8 });
      });
      points.push({ x: 1500, y: 700 }); polygon(context, points, ['#b8a09b', '#b18b84', '#ab786d', '#ac705b'][layer]);
    }
    for (let index = 0; index < 7; index++) {
      const x = 805 + index * 13 + Math.sin(state.time * .15 + index) * 3, y = 205 - Math.sin(index) * 11;
      line(context, [{ x: x - 3, y: y + 1 }, { x, y: y - 1 }, { x: x + 3, y: y + 1 }], '#77695e88', .8);
    }
  }
  function terrain() {
    const baseOffsets = [-10000, -7000, -5000, -3500, -2500, -1800, -1300, -950, -700, -510, -400, -330, -260, -218, -180, -150, -120, -100, -85, 85, 100, 120, 150, 180, 218, 260, 330, 400, 510, 700, 950, 1300, 1800, 2500, 3500, 5000, 7000, 10000];
    const start = Math.floor((camera.z - 8500) / 120) * 120;
    for (let z = start; z < camera.z + 8500; z += 120) {
      const center1 = world.riverX(z), center2 = world.riverX(z + 120);
      const offsets = z > -480 && z < 1800 ? [...baseOffsets, ...[-180, -110, -70, -40, 0, 40, 70, 110, 180].map(offset => CONFIG.runwayX + offset - (center1 + center2) / 2)].sort((first, second) => first - second) : baseOffsets;
      for (let index = 0; index < offsets.length - 1; index++) {
        if (offsets[index] === -85) continue;
        const x = center1 + offsets[index], x2 = center1 + offsets[index + 1], x3 = center2 + offsets[index + 1], x4 = center2 + offsets[index];
        const dx = (x + x2) / 2 - camera.x, dz = z - camera.z;
        const depth = dx * Math.sin(camera.heading) + dz * Math.cos(camera.heading);
        if (depth < -500 || depth > 8500 || Math.abs(dx * Math.cos(camera.heading) - dz * Math.sin(camera.heading)) > depth * 1.5 + 2200) continue;
        const height1 = cached(x, z), height2 = cached(x2, z), height3 = cached(x3, z + 120), height4 = cached(x4, z + 120);
        const average = (height1 + height2 + height3 + height4) / 4;
        const shade = clamp((height2 - height1) / 130 + (height3 - height2) / 350, -.7, .7);
        const variation = Math.sin(index * 18.7 + z * .12) * 3;
        const color = average < -40 ? [159 + shade * 26 + variation, 95 + shade * 21 + variation, 65 + shade * 14] : [183 + shade * 30 + variation, 120 + shade * 24 + variation, 78 + shade * 16 + variation];
        face([point(x, height1, z), point(x2, height2, z), point(x3, height3, z + 120), point(x4, height4, z + 120)], color);
      }
      const x1 = center1;
      face([point(x1 - 86, -120, z), point(x1 + 86, -120, z), point(center2 + 86, -120, z + 120), point(center2 - 86, -120, z + 120)], [84, 124, 112]);
      face([point(x1 - 73, -119.8, z), point(x1 - 45, -119.8, z), point(center2 - 45, -119.8, z + 120), point(center2 - 73, -119.8, z + 120)], [115, 149, 126]);
      if (Math.floor(z / 120) % 3 === 0) face([point(x1 - 14, -119.6, z + 20), point(x1 + 24, -119.6, z + 20), point(x1 + 24, -119.6, z + 22), point(x1 - 14, -119.6, z + 22)], [184, 180, 133]);
      for (const side of [-1, 1]) {
        for (const band of [150, 218, 330]) {
          const left = x1 + side * band, right = center2 + side * band;
          face([point(left, cached(left, z) + .7, z), point(left + side * 9, cached(left + side * 9, z) + .7, z), point(right + side * 9, cached(right + side * 9, z + 120) + .7, z + 120), point(right, cached(right, z + 120) + .7, z + 120)], band === 218 ? [192, 130, 83] : [146, 85, 58]);
        }
      }
    }
  }
  function mesas() {
    const bands = [0, .19, .24, .43, .49, .68, .74, 1];
    for (const mesa of world.mesas) {
      if (Math.hypot(mesa.x - camera.x, mesa.z - camera.z) > 10000) continue;
      for (let band = 0; band < bands.length - 1; band++) {
        const bottom = bands[band], top = bands[band + 1];
        for (let index = 0; index < mesa.vertices.length; index++) {
          const first = mesa.vertices[index], second = mesa.vertices[(index + 1) % mesa.vertices.length];
          const base = 1.22 - bottom * .38, cap = 1.22 - top * .38;
          const shade = Math.cos(index / 7 * TAU - 1) * 22;
          const color = band % 2 ? [167 + shade, 100 + shade * .7, 70 + shade * .5] : [191 + shade, 123 + shade * .8, 84 + shade * .6];
          face([point(mesa.x + first.x * base, mesa.y + bottom * mesa.height, mesa.z + first.z * base), point(mesa.x + second.x * base, mesa.y + bottom * mesa.height, mesa.z + second.z * base), point(mesa.x + second.x * cap, mesa.y + top * mesa.height, mesa.z + second.z * cap), point(mesa.x + first.x * cap, mesa.y + top * mesa.height, mesa.z + first.z * cap)], color);
        }
      }
      face(mesa.vertices.map(vertex => point(mesa.x + vertex.x * .84, mesa.y + mesa.height, mesa.z + vertex.z * .84)), [205, 147, 100]);
    }
  }
  function runway() {
    const { runwayX: x, runwayY: y } = CONFIG;
    for (let z = -55; z < 1335; z += 50) groundQuad(x - 61, z, x + 61, Math.min(z + 50, 1335), y + .1, [193, 157, 111]);
    for (let z = 0; z < 1280; z += 80) {
      groundQuad(x - 43, z, x + 43, z + 80, y + .5, z % 160 ? [105, 103, 86] : [108, 105, 87]);
      groundQuad(x - 2, z + 14, x + 2, z + 54, y + .85, [239, 215, 165]);
      groundQuad(x - 41, z, x - 39.5, z + 80, y + .8, [218, 192, 143]); groundQuad(x + 39.5, z, x + 41, z + 80, y + .8, [218, 192, 143]);
    }
    for (const threshold of [40, 1190]) for (let stripe = -3; stripe <= 3; stripe++) if (stripe) groundQuad(x + stripe * 10 - 3, threshold, x + stripe * 10 + 3, threshold + 38, y + 1.1, [244, 224, 179]);
    for (let z = 20; z < 1300; z += 110) {
      groundQuad(x - 51, z, x - 49, z + 3, y + 1, [255, 213, 131]); groundQuad(x + 49, z, x + 51, z + 3, y + 1, [255, 213, 131]);
    }
    const building = (cx, cz, width, length, height) => {
      groundQuad(cx - width, cz - length, cx + width, cz + length, y + .7, [91, 91, 75]);
      face([point(cx - width, y, cz - length), point(cx + width, y, cz - length), point(cx + width, y + height, cz - length), point(cx - width, y + height, cz - length)], [134, 122, 94]);
      face([point(cx + width, y, cz - length), point(cx + width, y, cz + length), point(cx + width, y + height, cz + length), point(cx + width, y + height, cz - length)], [103, 108, 89]);
      face([point(cx - width, y + height, cz - length), point(cx + width, y + height, cz - length), point(cx + width, y + height, cz + length), point(cx - width, y + height, cz + length)], [176, 161, 119]);
      face([point(cx - width * .7, y + 1, cz - length - .5), point(cx + width * .7, y + 1, cz - length - .5), point(cx + width * .7, y + height * .78, cz - length - .5), point(cx - width * .7, y + height * .78, cz - length - .5)], [72, 87, 75]);
    };
    building(x - 118, 490, 35, 46, 22); building(x - 130, 620, 24, 27, 14);
    const pad = world.rescue;
    groundQuad(pad.x - 65, pad.z - 70, pad.x + 65, pad.z + 70, pad.y + .6, [206, 161, 105]);
    groundQuad(pad.x - 3, pad.z - 30, pad.x + 3, pad.z + 30, pad.y + .9, [243, 208, 142]); groundQuad(pad.x - 27, pad.z - 3, pad.x + 27, pad.z + 3, pad.y + .9, [243, 208, 142]);
  }
  function details(state) {
    for (const item of world.details) {
      const vertex = project(item), top = project({ ...item, y: item.y + item.size * 2 });
      if (!vertex || !top || vertex.depth > 2900 || vertex.x < -20 || vertex.x > 1300 || vertex.y > 660) continue;
      const size = Math.min(14, item.size * 600 / vertex.depth);
      if (item.type === 'rock') { polygon(context, [{ x: vertex.x - size, y: vertex.y }, { x: vertex.x - size * .6, y: vertex.y - size * .6 }, { x: vertex.x + size * .45, y: vertex.y - size * .75 }, { x: vertex.x + size, y: vertex.y }], '#8f6949'); }
      else { line(context, [vertex, top], '#5f7251', Math.max(1, size * .23)); line(context, [{ x: top.x - size * .65, y: top.y + size * .5 }, { x: top.x - size * .65, y: top.y + size }, { x: top.x, y: top.y + size }], '#5f7251', Math.max(1, size * .18)); line(context, [{ x: top.x, y: top.y + size * .5 }, { x: top.x + size * .5, y: top.y + size * .5 }, { x: top.x + size * .5, y: top.y + size * .15 }], '#5f7251', Math.max(1, size * .18)); }
    }
    const sockBase = project(point(-400, 24, 285)), sockTop = project(point(-400, 48, 285));
    if (sockBase && sockTop && sockBase.depth < 2500) {
      line(context, [sockBase, sockTop], '#c8c0a1', 2);
      const length = 16 * 600 / sockTop.depth;
      for (let index = 0; index < 5; index++) polygon(context, [{ x: sockTop.x + index * length / 5, y: sockTop.y - 3 + index * .4 }, { x: sockTop.x + (index + 1) * length / 5, y: sockTop.y - 2.6 + index * .4 }, { x: sockTop.x + (index + 1) * length / 5, y: sockTop.y + 3 - index * .2 }, { x: sockTop.x + index * length / 5, y: sockTop.y + 3 - index * .2 }], index % 2 ? '#ecdbc0' : '#cf7447');
    }
    if (state.mission.kind === 'rescue') {
      const marker = world.rescue;
      for (let index = 15; index >= 0; index--) {
        const vertex = project(point(marker.x + Math.sin(index * .4 + state.time * .2) * index * 2, marker.y + index * 8 + 5, marker.z));
        if (!vertex) continue;
        context.globalAlpha = (1 - index / 20) * .35; context.fillStyle = '#e69955'; context.beginPath(); context.ellipse(vertex.x, vertex.y, (8 + index * 1.1) * 650 / vertex.depth, (10 + index) * 650 / vertex.depth, .2, 0, TAU); context.fill();
      }
      context.globalAlpha = 1;
    }
  }
  function rings(state) {
    if (state.mission.kind !== 'rings' || state.mode === 'title' || state.mode === 'complete' || state.mode === 'failed') return;
    for (let index = world.rings.length - 1; index >= 0; index--) {
      const ring = world.rings[index]; if (ring.passed || index > state.mission.ring + 1) continue;
      const center = project(ring); if (!center || center.depth > 6000) continue;
      const active = index === state.mission.ring;
      const vertices = Array.from({ length: 65 }, (_, step) => { const angle = step / 64 * TAU; return project(point(ring.x + Math.cos(angle) * ring.radius, ring.y + Math.sin(angle) * ring.radius, ring.z)); });
      if (vertices.some(vertex => !vertex)) continue;
      context.save(); context.shadowColor = active ? '#ffe3a2' : '#f3ba73'; context.shadowBlur = active ? 19 : 0;
      line(context, vertices, active ? '#ffe7a4' : '#e5b36a80', active ? 4 : 1.5);
      context.shadowBlur = 0;
      for (let step = 0; step < 8; step++) { const angle = step / 8 * TAU; const vertex = project(point(ring.x + Math.cos(angle) * ring.radius, ring.y + Math.sin(angle) * ring.radius, ring.z)); context.beginPath(); context.arc(vertex.x, vertex.y, active ? 3.2 : 1.5, 0, TAU); context.fillStyle = active ? '#fff7d0' : '#eac189'; context.fill(); }
      if (active) { label(context, `0${index + 1} / 06`, center.x, center.y - ring.radius * 660 / center.depth - 21, 9, '#fff0c7', 'center', 'Courier New'); label(context, `${Math.round(Math.hypot(ring.x - state.plane.x, ring.z - state.plane.z))} M`, center.x, center.y + ring.radius * 660 / center.depth + 21, 9, '#fff0c7', 'center', 'Courier New'); }
      context.restore();
    }
  }
  function targetMarker(state) {
    if (state.mode === 'title' || state.mode === 'complete' || state.mode === 'failed') return;
    const target = targetOf(state.mission, world), vertex = project({ ...target, y: target.y + (state.mission.kind === 'rings' ? 0 : 50) });
    if (state.mission.kind !== 'rings' && vertex && vertex.x > 10 && vertex.x < 1270 && vertex.y > 125 && vertex.y < 580) {
      const size = 12; line(context, [{ x: vertex.x, y: vertex.y - size }, { x: vertex.x + size, y: vertex.y }, { x: vertex.x, y: vertex.y + size }, { x: vertex.x - size, y: vertex.y }, { x: vertex.x, y: vertex.y - size }], '#ffdf9c', 1.4); label(context, state.mission.kind === 'rescue' ? 'SMOKE MARKER' : state.mission.waypoint ? 'DUSTY CREEK' : 'CARGO WAYPOINT', vertex.x, vertex.y - 24, 8, '#ffe4aa');
    }
  }
  function airplane(state) {
    const plane = state.plane;
    const centerX = state.mode === 'title' || state.mode === 'complete' || state.mode === 'failed' ? 726 : 640;
    const centerY = plane.grounded ? 514 : 480;
    if (plane.grounded) {
      context.save(); context.translate(centerX + 17, centerY + 43); context.scale(1, .21); context.fillStyle = '#584e3c55'; context.beginPath(); context.ellipse(0, 0, 143, 60, 0, 0, TAU); context.fill(); context.restore();
    }
    if (plane.dust > .01 || state.mode === 'complete') {
      const strength = Math.max(plane.dust, state.mode === 'complete' ? .2 : 0);
      for (let index = 0; index < 13; index++) { context.fillStyle = `rgba(230,184,124,${strength * .12})`; context.beginPath(); context.ellipse(centerX + Math.sin(index * 7) * 160, centerY + 45 + Math.cos(index * 3) * 12, 15 + index * 4, 5 + index, -.1, 0, TAU); context.fill(); }
    }
    context.save(); context.translate(centerX, centerY); context.rotate(plane.roll * .65); context.scale(1.06, 1.06);
    if (plane.crashed) context.rotate(.28);
    const steel = context.createLinearGradient(-120, -30, 130, 5); steel.addColorStop(0, '#ece3c2'); steel.addColorStop(.4, '#fff0c8'); steel.addColorStop(.6, '#d4c8a4'); steel.addColorStop(1, '#e9d4a9');
    line(context, [{ x: -69, y: 2 }, { x: -18, y: 48 }], '#424d45', 3); line(context, [{ x: 69, y: 2 }, { x: 18, y: 48 }], '#424d45', 3);
    context.fillStyle = '#273b38'; context.beginPath(); context.ellipse(-29, 45, 6.5, 12, -.12, 0, TAU); context.fill(); context.beginPath(); context.ellipse(29, 45, 6.5, 12, .12, 0, TAU); context.fill();
    line(context, [{ x: -22, y: 25 }, { x: -29, y: 45 }, { x: 29, y: 45 }, { x: 22, y: 25 }], '#a69b7d', 3);
    polygon(context, [{ x: -16, y: 1 }, { x: -126, y: 14 }, { x: -136, y: 9 }, { x: -136, y: -10 }, { x: -126, y: -17 }, { x: -16, y: -29 }, { x: 16, y: -29 }, { x: 126, y: -17 }, { x: 136, y: -10 }, { x: 136, y: 9 }, { x: 126, y: 14 }, { x: 16, y: 1 }], steel, '#7c7964');
    polygon(context, [{ x: -127, y: -16 }, { x: -99, y: -19 }, { x: -99, y: 11 }, { x: -125, y: 14 }, { x: -135, y: 9 }, { x: -135, y: -8 }], '#b9583d'); polygon(context, [{ x: 127, y: -16 }, { x: 99, y: -19 }, { x: 99, y: 11 }, { x: 125, y: 14 }, { x: 135, y: 9 }, { x: 135, y: -8 }], '#b9583d');
    line(context, [{ x: -133, y: -9 }, { x: -18, y: -22 }], '#fff6d9', 1); line(context, [{ x: 133, y: -9 }, { x: 18, y: -22 }], '#fff6d9', 1);
    for (const side of [-1, 1]) { line(context, [{ x: side * 97, y: -15 }, { x: side * 97, y: 9 }], '#907e62', 1); line(context, [{ x: side * 130, y: 4 }, { x: side * 45, y: -5 }], '#b5a587', 1); line(context, [{ x: side * 79, y: -3 }, { x: side * 10, y: 39 }], '#47564b', 2); line(context, [{ x: side * 80, y: -3 }, { x: side * 10, y: 39 }], '#ded8ad', .7); label(context, side === -1 ? 'W' : '07', side * 65, 3, 12, '#876c51'); }
    const body = context.createLinearGradient(-19, 0, 20, 0); body.addColorStop(0, '#b66d43'); body.addColorStop(.3, '#edb86e'); body.addColorStop(.55, '#ffe2a0'); body.addColorStop(1, '#b87a47');
    context.beginPath(); context.moveTo(-13, -39); context.bezierCurveTo(-25, -18, -15, 21, -7, 58); context.quadraticCurveTo(0, 69, 7, 58); context.bezierCurveTo(15, 21, 25, -18, 13, -39); context.closePath(); context.fillStyle = body; context.fill(); context.strokeStyle = '#8d754f'; context.stroke();
    polygon(context, [{ x: -14, y: -19 }, { x: -12, y: -32 }, { x: 12, y: -32 }, { x: 14, y: -19 }, { x: 10, y: -3 }, { x: -10, y: -3 }], '#3f5c56', '#e9d399');
    polygon(context, [{ x: -10, y: -28 }, { x: -2, y: -28 }, { x: -2, y: -7 }, { x: -11, y: -7 }], '#81a59a'); polygon(context, [{ x: 2, y: -28 }, { x: 10, y: -28 }, { x: 11, y: -7 }, { x: 2, y: -7 }], '#638b80');
    line(context, [{ x: -11, y: -24 }, { x: -4, y: -25 }], '#d1dac066', 2);
    polygon(context, [{ x: -7, y: 39 }, { x: -47, y: 47 }, { x: -49, y: 57 }, { x: -5, y: 57 }, { x: 5, y: 57 }, { x: 49, y: 57 }, { x: 47, y: 47 }, { x: 7, y: 39 }], '#ead9ae', '#9b8a65');
    polygon(context, [{ x: -43, y: 49 }, { x: -28, y: 46 }, { x: -28, y: 57 }, { x: -47, y: 57 }], '#b4583b'); polygon(context, [{ x: 43, y: 49 }, { x: 28, y: 46 }, { x: 28, y: 57 }, { x: 47, y: 57 }], '#b4583b');
    polygon(context, [{ x: -3, y: 55 }, { x: -4, y: 31 }, { x: 1, y: 20 }, { x: 5, y: 29 }, { x: 4, y: 59 }], '#bc6440', '#f4d497'); line(context, [{ x: 1, y: 23 }, { x: 1, y: 55 }], '#f9db9e', 1.4);
    context.fillStyle = '#c9b683'; context.beginPath(); context.ellipse(0, -39, 13, 8, 0, 0, TAU); context.fill();
    context.save(); context.translate(0, -46); context.scale(1, .29); context.fillStyle = '#e7e6c322'; context.beginPath(); context.ellipse(0, 0, 45, 45, 0, 0, TAU); context.fill(); context.rotate(state.time * 45); line(context, [{ x: -43, y: 0 }, { x: 43, y: 0 }], '#3b514480', 6); context.restore();
    context.fillStyle = '#f5d490'; context.beginPath(); context.ellipse(0, -46, 4, 3, 0, 0, TAU); context.fill();
    context.fillStyle = '#dd775c'; context.beginPath(); context.arc(-136, -1, 2.2, 0, TAU); context.fill(); context.fillStyle = '#b3d4aa'; context.beginPath(); context.arc(136, -1, 2.2, 0, TAU); context.fill();
    context.restore();
    if (plane.crashed) for (let index = 0; index < 13; index++) { const size = 10 + index * 4; context.fillStyle = `rgba(63,62,50,${.55 - index * .035})`; context.beginPath(); context.arc(centerX + Math.sin(index * 6 + state.time) * (index * 4), centerY - index * 13, size, 0, TAU); context.fill(); }
  }
  function cockpit(state) {
    const frame = context.createLinearGradient(0, 0, 1280, 0); frame.addColorStop(0, '#273a32'); frame.addColorStop(.5, '#53604a'); frame.addColorStop(1, '#2e4238');
    line(context, [{ x: -20, y: 671 }, { x: 130, y: 445 }, { x: 188, y: -30 }], '#172b2b', 24); line(context, [{ x: 1300, y: 671 }, { x: 1150, y: 445 }, { x: 1092, y: -30 }], '#172b2b', 24);
    line(context, [{ x: -20, y: 671 }, { x: 130, y: 445 }, { x: 188, y: -30 }], frame, 12); line(context, [{ x: 1300, y: 671 }, { x: 1150, y: 445 }, { x: 1092, y: -30 }], frame, 12);
    line(context, [{ x: 178, y: 0 }, { x: 1102, y: 0 }], '#273d36', 25);
    context.fillStyle = '#e9e0bb06'; polygon(context, [{ x: 200, y: 0 }, { x: 400, y: 0 }, { x: 1020, y: 646 }, { x: 800, y: 646 }], '#e9e0bb06');
    polygon(context, [{ x: 525, y: 654 }, { x: 556, y: 596 }, { x: 610, y: 574 }, { x: 670, y: 574 }, { x: 724, y: 596 }, { x: 755, y: 654 }], '#c3945a', '#ffe0a066');
    line(context, [{ x: 640, y: 576 }, { x: 640, y: 653 }], '#f2cb8a', 2);
    label(context, 'N 7 2 W F', 640, 632, 9, '#5b634a', 'center', 'Courier New');
  }
  function compass(state) {
    const heading = degrees(state.plane.heading);
    context.save(); context.beginPath(); context.rect(470, 101, 340, 37); context.clip();
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    for (let offset = -75; offset <= 75; offset += 5) {
      const value = Math.floor(heading / 5) * 5 + offset, x = 640 + (value - heading) * 3;
      const major = ((value % 45) + 45) % 45 === 0;
      line(context, [{ x, y: 106 }, { x, y: major ? 115 : 111 }], '#fff1ce99', 1);
      if (major) label(context, names[((Math.round(value / 45) % 8) + 8) % 8], x, 130, 8, '#ffe4b6', 'center', 'Courier New');
    }
    context.restore(); polygon(context, [{ x: 636, y: 99 }, { x: 644, y: 99 }, { x: 640, y: 105 }], '#ffdc95');
    line(context, [{ x: 615, y: 342 }, { x: 630, y: 342 }, { x: 635, y: 348 }], '#fff0c68c', 1); line(context, [{ x: 645, y: 348 }, { x: 650, y: 342 }, { x: 665, y: 342 }], '#fff0c68c', 1); context.fillStyle = '#fff0c6a0'; context.fillRect(639, 342, 2, 2);
  }
  function dial(cx, cy, radius, name, unit, value, type, plane) {
    const outer = context.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius); outer.addColorStop(0, '#817e62'); outer.addColorStop(.3, '#49524a'); outer.addColorStop(.65, '#151f1e'); outer.addColorStop(1, '#5c6552');
    context.fillStyle = outer; context.beginPath(); context.arc(cx, cy, radius + 5, 0, TAU); context.fill();
    context.fillStyle = '#0c1d1e'; context.beginPath(); context.arc(cx, cy, radius, 0, TAU); context.fill(); context.strokeStyle = '#99a18544'; context.lineWidth = 1; context.stroke();
    context.save(); context.beginPath(); context.arc(cx, cy, radius - 3, 0, TAU); context.clip();
    if (type === 'attitude') {
      context.save(); context.translate(cx, cy); context.rotate(-plane.roll); context.translate(0, plane.pitch * 90);
      context.fillStyle = '#426f74'; context.fillRect(-90, -120, 180, 120); context.fillStyle = '#926d42'; context.fillRect(-90, 0, 180, 120); line(context, [{ x: -90, y: 0 }, { x: 90, y: 0 }], '#e1d49d', 1.5);
      for (let index = -2; index <= 2; index++) if (index) line(context, [{ x: -9, y: index * 12 }, { x: 9, y: index * 12 }], '#e6deb1b3', 1);
      context.restore(); line(context, [{ x: cx - 26, y: cy }, { x: cx - 9, y: cy }, { x: cx, y: cy + 5 }, { x: cx + 9, y: cy }, { x: cx + 26, y: cy }], '#ffd58a', 2);
      polygon(context, [{ x: cx, y: cy - radius + 7 }, { x: cx - 4, y: cy - radius + 14 }, { x: cx + 4, y: cy - radius + 14 }], '#e0c68e');
    } else {
      const max = type === 'speed' ? 180 : type === 'altitude' ? 2000 : type === 'compass' ? 360 : type === 'fuel' ? 100 : 20;
      const count = type === 'compass' ? 12 : type === 'speed' ? 9 : 10;
      for (let index = 0; index <= count * 2; index++) {
        if (type === 'compass' && index === count * 2) continue;
        const angle = (type === 'compass' ? -90 + index / (count * 2) * 360 : -225 + index / (count * 2) * 270) * Math.PI / 180;
        const major = index % 2 === 0, inner = radius - (major ? 12 : 8);
        line(context, [{ x: cx + Math.cos(angle) * inner, y: cy + Math.sin(angle) * inner }, { x: cx + Math.cos(angle) * (radius - 5), y: cy + Math.sin(angle) * (radius - 5) }], '#b0c9a7', major ? 1.3 : .65);
        if (major && (index % 4 === 0 || type === 'compass')) {
          let text = Math.round(index / (count * 2) * max); if (type === 'altitude') text /= 100; if (type === 'compass') text = text === 0 || text === 360 ? 'N' : text === 90 ? 'E' : text === 180 ? 'S' : text === 270 ? 'W' : Math.round(text / 10); if (type === 'fuel') text = text === 0 ? 'E' : text === 100 ? 'F' : text / 100; if (type === 'vertical') text = Math.round(index / (count * 2) * 20) - 10;
          label(context, text, cx + Math.cos(angle) * (radius - 18), cy + Math.sin(angle) * (radius - 18) + 2, 7, '#d7dfb5', 'center', 'Courier New');
        }
      }
      const normalized = type === 'vertical' ? clamp((value + 10) / 20, 0, 1) : clamp(value / max, 0, 1);
      const angle = (type === 'compass' ? -90 + normalized * 360 : -225 + normalized * 270) * Math.PI / 180;
      context.shadowColor = '#f1d28b'; context.shadowBlur = 6;
      line(context, [{ x: cx - Math.cos(angle) * 8, y: cy - Math.sin(angle) * 8 }, { x: cx + Math.cos(angle) * (radius - 15), y: cy + Math.sin(angle) * (radius - 15) }], '#f9dca0', 1.6); context.shadowBlur = 0;
      context.fillStyle = '#c7ba8d'; context.beginPath(); context.arc(cx, cy, 3, 0, TAU); context.fill();
      context.fillStyle = '#071718'; context.fillRect(cx - 17, cy + 13, 34, 12); label(context, type === 'vertical' ? `${value >= 0 ? '+' : ''}${value.toFixed(1)}` : String(Math.round(value)).padStart(type === 'altitude' ? 4 : 3, '0'), cx, cy + 22, 8, '#dfdda7', 'center', 'Courier New');
    }
    const shine = context.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius); shine.addColorStop(0, '#c5d3bb1c'); shine.addColorStop(.5, '#c5d3bb00'); shine.addColorStop(1, '#00000011'); context.fillStyle = shine; context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2); context.restore();
    label(context, name, cx, cy + radius + 16, 7.5, '#d4cdb0'); label(context, unit, cx, cy + radius - 6, 5, '#adba96', 'center', 'Courier New');
  }
  function instruments(state) {
    const plane = state.plane, y = 651;
    const panel = context.createLinearGradient(0, y, 0, 800); panel.addColorStop(0, '#35473d'); panel.addColorStop(.18, '#293a33'); panel.addColorStop(1, '#1e302c');
    context.fillStyle = '#ac9b70'; context.fillRect(0, y - 4, 1280, 3); context.fillStyle = '#142622'; context.fillRect(0, y - 1, 1280, 9); context.fillStyle = panel; context.fillRect(0, y + 7, 1280, 150);
    line(context, [{ x: 0, y: y + 11 }, { x: 1280, y: y + 11 }], '#d1c08d22', 1);
    for (const x of [17, 237, 1043, 1263]) for (const screwY of [668, 755]) { context.fillStyle = '#172824'; context.beginPath(); context.arc(x, screwY, 3, 0, TAU); context.fill(); line(context, [{ x: x - 1.5, y: screwY - 1 }, { x: x + 1.5, y: screwY + 1 }], '#72816b', .8); }
    label(context, 'WAYFARER', 71, 686, 9, '#ded6b5', 'left'); label(context, 'FIELDCRAFT B-7', 71, 698, 5.5, '#8ca08c', 'left');
    label(context, 'POWER', 44, 719, 6, '#adba9c');
    for (let index = 0; index < 12; index++) { context.fillStyle = index < plane.throttle * 12 ? index > 9 ? '#edcc83' : '#a3ba87' : '#43554a'; context.fillRect(35, 746 - index * 2.1, 18, 1.3); }
    label(context, `${Math.round(plane.throttle * 100)}%`, 44, 760, 8, '#d9d5ad', 'center', 'Courier New');
    context.fillStyle = '#162c29'; context.fillRect(72, 709, 133, 42); context.strokeStyle = '#60745c88'; context.strokeRect(72, 709, 133, 42); label(context, 'ENGINE', 80, 720, 5.5, '#93aa8b', 'left'); label(context, `${Math.round(650 + plane.throttle * 2050)}`, 80, 739, 17, '#d9d9a1', 'left', 'Courier New'); label(context, 'RPM', 182, 739, 6, '#92a486');
    const dials = [
      ['AIRSPEED', 'KNOTS', plane.speed * 1.944, 'speed'], ['ATTITUDE', 'PITCH / BANK', 0, 'attitude'], ['ALTIMETER', 'FEET · AGL', Math.max(0, plane.y - plane.groundHeight) * 3.281, 'altitude'], ['HEADING', 'MAGNETIC', degrees(plane.heading), 'compass'], ['FUEL', 'USABLE · %', plane.fuel, 'fuel'], ['VERTICAL SPEED', 'M / SEC', plane.verticalSpeed, 'vertical'],
    ];
    dials.forEach((item, index) => dial(294 + index * 132, 708, 40, ...item, plane));
    context.fillStyle = '#162c29'; context.fillRect(1077, 681, 167, 42); context.strokeStyle = '#6f7a5b88'; context.strokeRect(1077, 681, 167, 42);
    label(context, 'COM 1 / DUSTY CREEK', 1089, 692, 5.8, '#9aa98b', 'left'); label(context, '122.800', 1090, 714, 21, '#dedcab', 'left', 'Courier New');
    for (const x of [1090, 1118, 1146]) { context.fillStyle = '#142721'; context.beginPath(); context.arc(x, 743, 7, 0, TAU); context.fill(); context.strokeStyle = '#596b54'; context.stroke(); line(context, [{ x, y: 737 }, { x, y: 741 }], '#d7d2a9', 1); }
    label(context, state.camera === 'cockpit' ? 'COCKPIT' : 'CHASE CAM', 1202, 742, 6, '#c3c7a5'); label(context, 'C TO SWITCH', 1202, 753, 5, '#839a85');
  }
  function render(state, dt = 1 / 60) {
    const rect = canvas.getBoundingClientRect(), ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    context.setTransform(width / 1280, 0, 0, height / 800, 0, 0);
    const plane = state.plane, cockpitView = state.camera === 'cockpit';
    const desired = { x: plane.x - Math.sin(plane.heading) * (cockpitView ? -2 : 90), y: plane.y + (cockpitView ? 2.6 : plane.grounded ? 32 : 33), z: plane.z - Math.cos(plane.heading) * (cockpitView ? -2 : 90), heading: plane.heading, pitch: cockpitView ? plane.pitch * .6 - .025 : -.075 + plane.pitch * .08 };
    if (!camera || state.cameraReset) { camera = { ...desired }; state.cameraReset = false; }
    const response = state.shot ? 1 : 1 - Math.exp(-Math.min(dt, .08) * 7);
    for (const key of ['x', 'y', 'z', 'pitch']) camera[key] = lerp(camera[key], desired[key], response);
    camera.heading += angleDelta(desired.heading, camera.heading) * response;
    const centerX = state.mode === 'title' || state.mode === 'complete' || state.mode === 'failed' ? 726 : 640;
    screenCenter = centerX;
    const cosine = Math.cos(camera.heading), sine = Math.sin(camera.heading), pitchCos = Math.cos(camera.pitch), pitchSin = Math.sin(camera.pitch);
    cameraPoint = vertex => {
      const dx = vertex.x - camera.x, dy = vertex.y - camera.y, dz = vertex.z - camera.z;
      const across = dx * cosine - dz * sine, depth = dx * sine + dz * cosine;
      const forward = dy * pitchSin + depth * pitchCos;
      const up = dy * pitchCos - depth * pitchSin;
      return { across, up, depth: forward };
    };
    project = vertex => {
      const view = cameraPoint(vertex); if (view.depth < 12) return null;
      return { x: centerX + view.across * 690 / view.depth, y: 292 - view.up * 690 / view.depth, depth: view.depth };
    };
    context.save(); context.beginPath(); context.rect(0, 0, 1280, 655); context.clip();
    if (plane.shake > .01) context.translate(Math.sin(state.time * 72) * plane.shake * 9, Math.cos(state.time * 81) * plane.shake * 7);
    sky(state); faces = []; groundFaces = []; terrain(); mesas(); runway(); faces.sort((first, second) => second.depth - first.depth);
    for (const item of faces) polygon(context, item.vertices, item.color);
    groundFaces.sort((first, second) => first.height - second.height || second.depth - first.depth);
    for (const item of groundFaces) polygon(context, item.vertices, item.color);
    details(state); rings(state); targetMarker(state);
    const vignette = context.createRadialGradient(730, 340, 180, 640, 340, 850); vignette.addColorStop(0, '#142c2300'); vignette.addColorStop(.7, '#333b2810'); vignette.addColorStop(1, '#142c2344'); context.fillStyle = vignette; context.fillRect(0, 0, 1280, 660);
    if (state.mode === 'title' || state.mode === 'complete' || state.mode === 'failed') { const fade = context.createLinearGradient(0, 0, 530, 0); fade.addColorStop(0, '#293b326e'); fade.addColorStop(1, '#293b3200'); context.fillStyle = fade; context.fillRect(0, 0, 530, 655); }
    if (cockpitView) cockpit(state); else airplane(state);
    compass(state); context.restore(); instruments(state);
    return { faces: faces.length, camera: { ...camera } };
  }
  return { render };
}
