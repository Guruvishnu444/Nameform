/**
 * Linear interpolation between `a` and `b`.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) for reproducible particle distributions.
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Permutation helper matching the GLSL Ashima 2D simplex noise implementation.
function mod289Vec3(x: number): number {
  return x - Math.floor(x * (1.0 / 289.0)) * 289.0;
}

function permute(x: number): number {
  return mod289Vec3((x * 34.0 + 10.0) * x);
}

/**
 * 2D Simplex noise returning values approximately in [-1, 1].
 * Mirrors the GLSL `snoise(vec2)` function in `particles.vert.glsl`.
 */
export function simplex2D(vx: number, vy: number): number {
  const C0 = 0.211324865405187; // (3 - sqrt(3)) / 6
  const C1 = 0.366025403784439; // 0.5 * (sqrt(3) - 1)
  const C2 = -0.577350269189626; // -1 + 2 * C0
  const C3 = 0.024390243902439; // 1 / 41

  // First corner
  const s = (vx + vy) * C1;
  const ix = Math.floor(vx + s);
  const iy = Math.floor(vy + s);
  const t = (ix + iy) * C0;

  const x0 = vx - (ix - t);
  const y0 = vy - (iy - t);

  // Determine simplex triangle
  const i1x = x0 > y0 ? 1.0 : 0.0;
  const i1y = x0 > y0 ? 0.0 : 1.0;

  const x1 = x0 - i1x + C0;
  const y1 = y0 - i1y + C0;
  const x2 = x0 + C2;
  const y2 = y0 + C2;

  const iix = mod289Vec3(ix);
  const iiy = mod289Vec3(iy);

  const p0 = permute(permute(iiy) + iix);
  const p1 = permute(permute(iiy + i1y) + iix + i1x);
  const p2 = permute(permute(iiy + 1.0) + iix + 1.0);

  let m0 = Math.max(0.5 - (x0 * x0 + y0 * y0), 0.0);
  let m1 = Math.max(0.5 - (x1 * x1 + y1 * y1), 0.0);
  let m2 = Math.max(0.5 - (x2 * x2 + y2 * y2), 0.0);

  m0 = m0 * m0;
  m0 = m0 * m0;
  m1 = m1 * m1;
  m1 = m1 * m1;
  m2 = m2 * m2;
  m2 = m2 * m2;

  const gx0 = 2.0 * (p0 * C3 - Math.floor(p0 * C3)) - 1.0;
  const gx1 = 2.0 * (p1 * C3 - Math.floor(p1 * C3)) - 1.0;
  const gx2 = 2.0 * (p2 * C3 - Math.floor(p2 * C3)) - 1.0;

  const hx0 = Math.abs(gx0) - 0.5;
  const hx1 = Math.abs(gx1) - 0.5;
  const hx2 = Math.abs(gx2) - 0.5;

  const ox0 = Math.floor(gx0 + 0.5);
  const ox1 = Math.floor(gx1 + 0.5);
  const ox2 = Math.floor(gx2 + 0.5);

  const ax0 = gx0 - ox0;
  const ax1 = gx1 - ox1;
  const ax2 = gx2 - ox2;

  m0 *= 1.79284291400159 - 0.85373472095314 * (ax0 * ax0 + hx0 * hx0);
  m1 *= 1.79284291400159 - 0.85373472095314 * (ax1 * ax1 + hx1 * hx1);
  m2 *= 1.79284291400159 - 0.85373472095314 * (ax2 * ax2 + hx2 * hx2);

  const g0 = ax0 * x0 + hx0 * y0;
  const g1 = ax1 * x1 + hx1 * y1;
  const g2 = ax2 * x2 + hx2 * y2;

  return 130.0 * (m0 * g0 + m1 * g1 + m2 * g2);
}

/**
 * 2D divergence-free curl noise computed via finite differences.
 * Writes `(dx, dy)` into `out` at indices `[0, 1]` to avoid allocation.
 */
export function curlNoise2D(x: number, y: number, out: Float32Array): void {
  const eps = 0.05;
  const n1 = simplex2D(x, y + eps);
  const n2 = simplex2D(x, y - eps);
  const n3 = simplex2D(x + eps, y);
  const n4 = simplex2D(x - eps, y);

  out[0] = (n1 - n2) / (2.0 * eps);
  out[1] = -(n3 - n4) / (2.0 * eps);
}
