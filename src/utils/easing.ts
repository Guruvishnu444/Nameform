/**
 * Clamps a numeric value between `min` and `max`.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Hermite interpolation between 0 and 1 when `x` is within `[edge0, edge1]`.
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Quintic smoothstep with zero first and second derivatives at both edges.
 */
export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Cubic ease-out curve. Matches `easeOutCubic` in `particles.vert.glsl`.
 */
export function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

/**
 * Quartic ease-out curve for crisp settling.
 */
export function easeOutQuart(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv * inv;
}

/**
 * Frame-rate-independent exponential damping from `current` toward `target`.
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}
