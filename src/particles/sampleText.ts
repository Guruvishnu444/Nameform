import { createRng } from '../utils/math';
import { clamp } from '../utils/easing';
import { MAX_DESKTOP_PARTICLES, MAX_MOBILE_PARTICLES, FORMED_POINT_SIZE_MIN, FORMED_POINT_SIZE_MAX } from './particleSystem';

export interface SampledParticleData {
  count: number;
  targetPositions: Float32Array;
  startPositions: Float32Array;
  delays: Float32Array;
  sizes: Float32Array;
  brightness: Float32Array;
  seeds: Float32Array;
  ambient: Float32Array;
}

const FONT_FAMILY = 'GeometricDisplay';

/**
 * Ensures the self-hosted woff2 font is loaded before offscreen canvas measurement.
 */
export async function ensureFontLoaded(): Promise<void> {
  if (!('fonts' in document)) {
    return;
  }
  try {
    await document.fonts.load(`800 120px "${FONT_FAMILY}"`, 'GURUVISHNU S');
    await document.fonts.ready;
  } catch {
    // Fallback gracefully to system geometric sans if Font Loading API rejects
  }
}

/**
 * Returns the maximum particle budget (60,000 desktop / 25,000 mobile or low-end GPU).
 */
export function getAdaptiveParticleCount(viewportWidth: number, isWebGL2: boolean): number {
  const cores = navigator.hardwareConcurrency ?? 4;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const isMobileViewport = viewportWidth < 768;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  if (!isWebGL2 || isMobileViewport || isCoarsePointer || cores <= 4 || deviceMemory <= 2) {
    return MAX_MOBILE_PARTICLES;
  }
  return MAX_DESKTOP_PARTICLES;
}

/**
 * Samples filled pixels of `text` rendered onto a 2x offscreen canvas on a regular grid
 * (every 1–2 CSS px, alpha > 128, sub-0.5 px jitter) so the formed letters look solid.
 */
export function sampleTextParticles(
  text: string,
  viewportWidth: number,
  viewportHeight: number,
  maxParticleCount: number,
): SampledParticleData {
  const safeWidth = Math.max(320, Math.round(viewportWidth));
  const safeHeight = Math.max(240, Math.round(viewportHeight));

  // Render offscreen text canvas at 2x resolution for crisp glyph edges
  const sampleScale = 2;
  const canvasWidth = Math.max(1, safeWidth * sampleScale);
  const canvasHeight = Math.max(1, safeHeight * sampleScale);

  const offscreen = document.createElement('canvas');
  offscreen.width = canvasWidth;
  offscreen.height = canvasHeight;

  const ctx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Failed to acquire 2D context for text particle sampling.');
  }

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Measure at reference size and scale cleanly to ~85% of viewport width
  const refSize = 200;
  const fontStack = `"${FONT_FAMILY}", "Montserrat", "Futura", "Helvetica Neue", Arial, sans-serif`;
  ctx.font = `800 ${refSize}px ${fontStack}`;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0.045em';
  }

  const metrics = ctx.measureText(text);
  const measuredWidth = Math.max(1, metrics.width);
  const desiredWidth = canvasWidth * 0.85;
  let fontSize = (refSize * desiredWidth) / measuredWidth;

  // Prevent overly tall text on ultra-short landscape viewports
  const maxHeightFontSize = canvasHeight * 0.52;
  fontSize = clamp(fontSize, 16 * sampleScale, maxHeightFontSize);

  ctx.font = `800 ${fontSize.toFixed(2)}px ${fontStack}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvasWidth * 0.5, canvasHeight * 0.5);

  const imageData = ctx.getImageData(0, 0, canvasWidth, canvasHeight).data;

  // Regular-grid sampling starting at 2 offscreen pixels (= 1.0 CSS px at 2x resolution).
  // If sampled points exceed maxParticleCount, increase gridStep for even coverage.
  let gridStep = 2;
  const sampledX: number[] = [];
  const sampledY: number[] = [];

  const collectGrid = (step: number): void => {
    sampledX.length = 0;
    sampledY.length = 0;
    for (let y = 0; y < canvasHeight; y += step) {
      const rowOffset = y * canvasWidth * 4;
      for (let x = 0; x < canvasWidth; x += step) {
        const alpha = imageData[rowOffset + x * 4 + 3] ?? 0;
        if (alpha > 128) {
          sampledX.push(x);
          sampledY.push(y);
        }
      }
    }
  };

  collectGrid(gridStep);
  while (sampledX.length > maxParticleCount && gridStep < 12) {
    gridStep++;
    collectGrid(gridStep);
  }

  const totalSampled = sampledX.length;
  const count = Math.max(1, Math.min(totalSampled, maxParticleCount));

  const targetPositions = new Float32Array(count * 3);
  const startPositions = new Float32Array(count * 3);
  const delays = new Float32Array(count);
  const sizes = new Float32Array(count);
  const brightness = new Float32Array(count);
  const seeds = new Float32Array(count);
  const ambient = new Float32Array(count);

  const rng = createRng(0x517cc1b7 ^ (safeWidth * 31 + safeHeight * 17));
  const halfW = safeWidth * 0.5;
  const halfH = safeHeight * 0.5;
  const maxDim = Math.max(safeWidth, safeHeight);
  const gridSpacingCss = gridStep / sampleScale;
  const jitterAmplitude = 0.42; // < 0.5 CSS px to break grid moiré without opening gaps

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const seed = rng();
    seeds[i] = seed;

    let tx = 0;
    let ty = 0;

    if (totalSampled > 0) {
      // Reuse targets in deterministic sequential order, never at random
      const sampleIdx = i % totalSampled;
      const px = sampledX[sampleIdx]! / sampleScale;
      const py = sampledY[sampleIdx]! / sampleScale;
      tx = px - halfW + (rng() - 0.5) * jitterAmplitude;
      ty = halfH - py + (rng() - 0.5) * jitterAmplitude;
    } else {
      tx = (rng() - 0.5) * safeWidth * 0.8;
      ty = (rng() - 0.5) * safeHeight * 0.15;
    }

    const depthNorm = rng() * 2 - 1; // [-1, 1]
    const tz = depthNorm * 18;

    targetPositions[i3] = tx;
    targetPositions[i3 + 1] = ty;
    targetPositions[i3 + 2] = tz;

    // ~2.5% of particles act as faint ambient dust motes visible at scroll 0
    const isAmbient = rng() < 0.025 ? 1.0 : 0.0;
    ambient[i] = isAmbient;

    if (isAmbient > 0.5) {
      startPositions[i3] = (rng() - 0.5) * safeWidth * 0.92;
      startPositions[i3 + 1] = (rng() - 0.5) * safeHeight * 0.88;
      startPositions[i3 + 2] = tz;
      delays[i] = rng() * 0.16;
    } else {
      // Assign one of the 4 outer edges: 0=top, 1=bottom, 2=left, 3=right
      const side = Math.floor(rng() * 4);
      const margin = 36 + rng() * maxDim * 0.36;
      const spreadX = (rng() - 0.5) * safeWidth * 1.18;
      const spreadY = (rng() - 0.5) * safeHeight * 1.18;

      if (side === 0) {
        startPositions[i3] = spreadX;
        startPositions[i3 + 1] = halfH + margin;
      } else if (side === 1) {
        startPositions[i3] = spreadX;
        startPositions[i3 + 1] = -halfH - margin;
      } else if (side === 2) {
        startPositions[i3] = -halfW - margin;
        startPositions[i3 + 1] = spreadY;
      } else {
        startPositions[i3] = halfW + margin;
        startPositions[i3 + 1] = spreadY;
      }
      startPositions[i3 + 2] = tz;
      delays[i] = rng() * 0.44;
    }

    // Point size at least the grid spacing (1.6–2.2 CSS px at DPR 1) so neighboring dots overlap
    const minSize = Math.max(FORMED_POINT_SIZE_MIN, gridSpacingCss * 1.15);
    const maxSize = Math.max(FORMED_POINT_SIZE_MAX, minSize + 0.15);
    const size = clamp(minSize + rng() * (maxSize - minSize), minSize, maxSize);
    sizes[i] = size;

    // Grayscale depth variation (light gray to crisp white)
    const lum = clamp(0.62 + (depthNorm * 0.5 + 0.5) * 0.26 + rng() * 0.12, 0.6, 1.0);
    brightness[i] = lum;
  }

  return {
    count,
    targetPositions,
    startPositions,
    delays,
    sizes,
    brightness,
    seeds,
    ambient,
  };
}
