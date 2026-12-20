export const RUNWAY = Object.freeze({
  x: 0, z: -40, minZ: -700, maxZ: 620, width: 74,
  heading: 0, elevation: 0
});
export const STATION = Object.freeze({ x: 180, z: -260 });
export const DROP_PAD = Object.freeze({ x: 215, z: -410, radius: 38 });
export const CREVASSE_ROUTE = [
  { x: 620, z: -960 }, { x: 630, z: -1270 }, { x: 665, z: -1580 },
  { x: 735, z: -1890 }, { x: 820, z: -2200 }
];
// The sounding track coils across the plateau, gaining height at each marked air layer.
export const SOUNDING_RINGS = [
  { x: -82, y: 103, z: -1050, radius: 47, heading: -0.10 },
  { x: -140, y: 145, z: -1430, radius: 48, heading: -0.08 },
  { x: -132, y: 187, z: -1810, radius: 50, heading: 0.13 },
  { x: -46, y: 229, z: -2170, radius: 52, heading: 0.32 },
  { x: 109, y: 272, z: -2490, radius: 54, heading: 0.48 },
  { x: 340, y: 315, z: -2730, radius: 56, heading: 0.75 }
];
export const ICE_ZONE = { low: 166, high: 283 };
export const METERS_TO_FEET = 3.28084;
export const MS_TO_KNOTS = 1.94384;
export const MS_TO_FPM = 196.8504;

export function insideRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 && z >= RUNWAY.minZ && z <= RUNWAY.maxZ;
}
