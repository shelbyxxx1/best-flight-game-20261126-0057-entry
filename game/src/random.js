export function seeded(seed = 1) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
export function noise(x, z, seed = 1) {
  const sample = (left, back) => { let hash = Math.imul(left ^ seed, 374761393) + Math.imul(back, 668265263); hash = Math.imul(hash ^ (hash >>> 13), 1274126177); return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295; };
  const left = Math.floor(x), back = Math.floor(z);
  let along = x - left, forward = z - back;
  along = along * along * (3 - 2 * along); forward = forward * forward * (3 - 2 * forward);
  return (sample(left, back) * (1 - along) + sample(left + 1, back) * along) * (1 - forward) + (sample(left, back + 1) * (1 - along) + sample(left + 1, back + 1) * along) * forward;
}
