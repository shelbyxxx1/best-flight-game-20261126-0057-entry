import { CONFIG, smooth, lerp } from './config.js';
import { seeded, noise } from './random.js';

export function riverX(z) { return 350 + Math.sin(z / 1050) * 310 + Math.sin(z / 2600 + 0.3) * 300; }
export function createWorld(seed) {
  const random = seeded(seed), mesas = [], details = [];
  const rescue = { x: riverX(3850) - 350, z: 3850, y: 28 };
  const terrain = (x, z) => {
    const distance = Math.abs(x - riverX(z));
    const shelf = smooth(85, 260, distance) * 126 + smooth(290, 510, distance) * 30;
    let height = -124 + shelf + (noise(x / 360, z / 380, seed) * 27 + noise(x / 110, z / 130, seed + 2) * 8) * smooth(65, 230, distance);
    height += smooth(600, 1250, distance) * (35 + noise(x / 900, z / 870, seed + 4) * 70);
    const strip = (1 - smooth(70, 180, Math.abs(x - CONFIG.runwayX))) * (1 - smooth(780, 1000, Math.abs(z - 640)));
    height = lerp(height, CONFIG.runwayY, strip);
    const clearing = 1 - smooth(110, 200, Math.hypot(x - rescue.x, z - rescue.z));
    return lerp(height, rescue.y, clearing);
  };
  for (let index = 0; index < 38; index++) {
    const z = -1400 + random() * 12500;
    const side = index % 2 ? 1 : -1;
    const x = riverX(z) + side * (740 + random() * 2200);
    const radius = 95 + random() * 290;
    const height = 120 + random() * 330;
    const vertices = Array.from({ length: 7 }, (_, point) => { const angle = point / 7 * Math.PI * 2; return { x: Math.cos(angle) * radius * (.75 + random() * .3), z: Math.sin(angle) * radius * (.6 + random() * .3) }; });
    mesas.push({ x, z, y: terrain(x, z) - 12, radius, height, vertices, tint: random() });
  }
  for (let index = 0; index < 520; index++) {
    const x = -3200 + random() * 6400, z = -1200 + random() * 10500;
    const y = terrain(x, z);
    if (Math.abs(x - CONFIG.runwayX) < 100 && z > -100 && z < 1400 || y < -50) continue;
    details.push({ x, y, z, size: 2 + random() * 7, type: random() > .48 ? 'cactus' : 'rock' });
  }
  const rings = Array.from({ length: 6 }, (_, index) => {
    const z = 1700 + index * 790;
    return { x: riverX(z) - (index % 2 ? 65 : 0), y: 115 + Math.sin(index * 1.4) * 48, z, radius: CONFIG.ringRadius, passed: false };
  });
  const insideMesa = (x, z, mesa, scale) => {
    let inside = false;
    for (let index = 0, previous = mesa.vertices.length - 1; index < mesa.vertices.length; previous = index++) {
      const first = mesa.vertices[index], second = mesa.vertices[previous];
      const x1 = mesa.x + first.x * scale, z1 = mesa.z + first.z * scale;
      const x2 = mesa.x + second.x * scale, z2 = mesa.z + second.z * scale;
      if ((z1 > z) !== (z2 > z) && x < (x2 - x1) * (z - z1) / (z2 - z1) + x1) inside = !inside;
    }
    return inside;
  };
  const surface = (x, z) => {
    let height = terrain(x, z);
    for (const mesa of mesas) {
      if (mesa.y + mesa.height <= height || Math.hypot(x - mesa.x, z - mesa.z) > mesa.radius * 1.4 || !insideMesa(x, z, mesa, 1.22)) continue;
      let lower = .84, upper = 1.22;
      if (!insideMesa(x, z, mesa, lower)) for (let step = 0; step < 8; step++) { const middle = (lower + upper) / 2; if (insideMesa(x, z, mesa, middle)) upper = middle; else lower = middle; }
      height = Math.max(height, mesa.y + mesa.height * (1.22 - lower) / .38);
    }
    return height;
  };
  return { seed, terrain, surface, mesas, details, rings, rescue, delivery: { x: riverX(2850), y: 150, z: 2850 }, riverX };
}
export function onRunway(x, z) { return Math.abs(x - CONFIG.runwayX) < CONFIG.runwayWidth / 2 && z > CONFIG.runwayStart && z < CONFIG.runwayEnd; }
