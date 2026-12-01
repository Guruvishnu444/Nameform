import { createRng } from '../utils/math';
import { clamp } from '../utils/easing';

export interface SampledParticleData {
  count: number;
  targetPositions: Float32Array;
  startPositions: Float32Array;
  delays: Float32Array;
  sizes: Float32Array;
  brightness: Float32Array;
  seeds: Float32Array;
  ambient: Float32Array;
  networkIndices: Uint32Array;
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
 * Chooses an adaptive particle count in the 15,000–30,000 range
 * based on viewport size, pointer coarseness, and device concurrency/memory.
 */
export function getAdaptiveParticleCount(viewportWidth: number, isWebGL2: boolean): number {
  const cores = navigator.hardwareConcurrency ?? 4;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const isMobileViewport = viewportWidth < 768;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  if (!isWebGL2 || isMobileViewport || isCoarsePointer || cores <= 4 || deviceMemory <= 2) {
    return 15000;
  }
  if (viewportWidth >= 1280 && cores >= 8 && deviceMemory >= 8) {
    return 28000;
  }
  if (viewportWidth >= 1024 && cores >= 6) {
    return 24000;
  }
  return 19000;
}

/**
 * Samples filled pixels of `text` rendered onto an offscreen canvas,
 * auto-scaling to ~85% of viewport width on a single centered line.
 */
export function sampleTextParticles(
  text: string,
  viewportWidth: number,
  viewportHeight: number,
  targetCount: number,
): SampledParticleData {
  const safeWidth = Math.max(320, Math.round(viewportWidth));
  const safeHeight = Math.max(240, Math.round(viewportHeight));

  // Higher sampling density on narrower screens preserves crisp glyph edges
  const rawScale = safeWidth < 768 ? 2.0 : 1.5;
  const sampleScale = Math.min(rawScale, 2600 / safeWidth);

  const canvasWidth = Math.max(1, Math.round(safeWidth * sampleScale));
  const canvasHeight = Math.max(1, Math.round(safeHeight * sampleScale));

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
  const filledX: number[] = [];
  const filledY: number[] = [];

  for (let y = 0; y < canvasHeight; y++) {
    const rowOffset = y * canvasWidth * 4;
    for (let x = 0; x < canvasWidth; x++) {
      const alpha = imageData[rowOffset + x * 4 + 3] ?? 0;
      if (alpha > 110) {
        filledX.push(x);
        filledY.push(y);
      }
    }
  }

  const totalFilled = filledX.length;
  const count = targetCount;

  const targetPositions = new Float32Array(count * 3);
  const startPositions = new Float32Array(count * 3);
  const delays = new Float32Array(count);
  const sizes = new Float32Array(count);
  const brightness = new Float32Array(count);
  const seeds = new Float32Array(count);
  const ambient = new Float32Array(count);

  // Build a shuffled index order of filled pixels for uniform coverage across every glyph
  const rng = createRng(0x517cc1b7 ^ (safeWidth * 31 + safeHeight * 17));
  const order = new Uint32Array(totalFilled);
  for (let i = 0; i < totalFilled; i++) {
    order[i] = i;
  }
  for (let i = totalFilled - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }

  const halfW = safeWidth * 0.5;
  const halfH = safeHeight * 0.5;
  const maxDim = Math.max(safeWidth, safeHeight);
  const jitterRadius = 0.85 / sampleScale;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const seed = rng();
    seeds[i] = seed;

    let tx = 0;
    let ty = 0;

    if (totalFilled > 0) {
      const pixelIdx = order[i % totalFilled]!;
      const px = filledX[pixelIdx]! / sampleScale;
      const py = filledY[pixelIdx]! / sampleScale;
      tx = px - halfW + (rng() - 0.5) * jitterRadius;
      ty = halfH - py + (rng() - 0.5) * jitterRadius;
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

    // Fine dust sizes strictly between 1.0 and 2.0 CSS px
    const size = clamp(1.0 + rng() * 0.85 + depthNorm * 0.15, 1.0, 2.0);
    sizes[i] = size;

    // Grayscale depth variation (light gray to crisp white)
    const lum = clamp(0.56 + (depthNorm * 0.5 + 0.5) * 0.3 + rng() * 0.14, 0.55, 1.0);
    brightness[i] = lum;
  }

  // Subset of ~1,500 particles (1,100 on mobile) for the spatial-hash network lines
  const desiredNetwork = safeWidth < 768 ? 1100 : 1500;
  const networkCount = Math.min(desiredNetwork, count);
  const networkIndices = new Uint32Array(networkCount);
  const step = count / networkCount;
  for (let i = 0; i < networkCount; i++) {
    networkIndices[i] = Math.min(count - 1, Math.floor(i * step));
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
    networkIndices,
  };
}
