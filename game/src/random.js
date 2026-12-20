export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const radians = degrees => degrees * Math.PI / 180;
export const degrees = radians => radians * 180 / Math.PI;
export const headingDegrees = angle => ((Math.round(degrees(angle)) % 360) + 360) % 360;
export const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const ease = (current, target, rate, dt) => mix(current, target, 1 - Math.exp(-rate * dt));

export function seededRandom(seed = 8149) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function hashNoise(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7 + 9.83) * 43758.5453;
  return n - Math.floor(n);
}

export function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = smooth(x - ix), fz = smooth(z - iz);
  const a = mix(hashNoise(ix, iz), hashNoise(ix + 1, iz), fx);
  const b = mix(hashNoise(ix, iz + 1), hashNoise(ix + 1, iz + 1), fx);
  return mix(a, b, fz);
}
