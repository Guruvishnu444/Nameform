import './style.css';
import { SceneRenderer } from './core/renderer';
import { ScrollController } from './core/scroll';
import { AnimationLoop } from './core/loop';
import {
  ensureFontLoaded,
  getAdaptiveParticleCount,
  sampleTextParticles,
} from './particles/sampleText';
import { ParticleSystem } from './particles/particleSystem';
import { ParticleNetwork } from './particles/network';
import { clamp, damp } from './utils/easing';

const DISPLAY_NAME = 'GURUVISHNU S';
const RESIZE_DEBOUNCE_MS = 180;

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('webgl-canvas');
  const spacer = document.querySelector<HTMLElement>('.scroll-spacer');

  if (!(canvas instanceof HTMLCanvasElement) || !spacer) {
    throw new Error('Required portfolio DOM elements are missing.');
  }

  // Wait for self-hosted woff2 geometric font before offscreen text sampling
  await ensureFontLoaded();

  const renderer = new SceneRenderer(canvas);
  const scroll = new ScrollController(spacer);

  let particleCount = getAdaptiveParticleCount(renderer.width, renderer.isWebGL2);
  const initialData = sampleTextParticles(
    DISPLAY_NAME,
    renderer.width,
    renderer.height,
    particleCount,
  );

  const particleSystem = new ParticleSystem(initialData, renderer.pixelRatio);
  const network = new ParticleNetwork(initialData);

  renderer.scene.add(network.lines);
  renderer.scene.add(particleSystem.points);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isReducedMotion = reducedMotionQuery.matches;

  // Smoothed state
  let dampedProgress = isReducedMotion ? 1 : scroll.getTargetProgress();
  let targetMouseX = 0;
  let targetMouseY = 0;
  let targetMouseStrength = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseStrength = 0;

  const updatePointerTarget = (clientX: number, clientY: number): void => {
    targetMouseX = clientX - renderer.width * 0.5;
    targetMouseY = renderer.height * 0.5 - clientY;
    targetMouseStrength = 1;
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (isReducedMotion) {
      return;
    }
    if (event.pointerType === 'touch') {
      return;
    }
    updatePointerTarget(event.clientX, event.clientY);
  };

  const handlePointerLeave = (): void => {
    targetMouseStrength = 0;
  };

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
  window.addEventListener('blur', handlePointerLeave, { passive: true });

  const loop = new AnimationLoop((nowMs, elapsedSec, dtSec) => {
    if (isReducedMotion) {
      dampedProgress = 1;
      mouseStrength = 0;
    } else {
      scroll.raf(nowMs);
      dampedProgress = damp(dampedProgress, scroll.getTargetProgress(), 7.5, dtSec);
      mouseX = damp(mouseX, targetMouseX, 12, dtSec);
      mouseY = damp(mouseY, targetMouseY, 12, dtSec);
      const strengthLambda = targetMouseStrength > mouseStrength ? 8.5 : 4.2;
      mouseStrength = damp(mouseStrength, targetMouseStrength, strengthLambda, dtSec);
    }

    const mouseRadius = clamp(renderer.width * 0.085, 72, 130);
    const curlScale = clamp(Math.min(renderer.width, renderer.height) * 0.08, 28, 72);

    const frameParams = {
      progress: dampedProgress,
      time: elapsedSec,
      pixelRatio: renderer.pixelRatio,
      mouseX,
      mouseY,
      mouseStrength,
      mouseRadius,
      curlScale,
      reducedMotion: isReducedMotion,
    };

    particleSystem.update(frameParams);
    network.update(frameParams, renderer.width);
    renderer.render();
  });

  // Debounced resize handler re-samples text to stay ~85% of viewport width
  let resizeTimer: number | null = null;

  const applyResize = (): void => {
    const nextW = window.innerWidth;
    const nextH = window.innerHeight;
    renderer.resize(nextW, nextH);

    particleCount = getAdaptiveParticleCount(renderer.width, renderer.isWebGL2);
    const nextData = sampleTextParticles(
      DISPLAY_NAME,
      renderer.width,
      renderer.height,
      particleCount,
    );

    particleSystem.updateData(nextData);
    network.updateData(nextData);
    scroll.refresh();

    if (isReducedMotion) {
      loop.renderOnce();
    }
  };

  const handleResize = (): void => {
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
    }
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      applyResize();
    }, RESIZE_DEBOUNCE_MS);
  };

  window.addEventListener('resize', handleResize, { passive: true });

  const handleReducedMotionChange = (event: MediaQueryListEvent): void => {
    isReducedMotion = event.matches;
    if (isReducedMotion) {
      loop.stop();
      loop.renderOnce();
    } else {
      dampedProgress = scroll.getTargetProgress();
      loop.start();
    }
  };
  reducedMotionQuery.addEventListener('change', handleReducedMotionChange);

  // Initial execution
  if (isReducedMotion) {
    loop.renderOnce();
  } else {
    loop.start();
  }

  // Cleanup for page unload and Vite HMR
  const cleanup = (): void => {
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
    }
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerleave', handlePointerLeave);
    window.removeEventListener('blur', handlePointerLeave);
    reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);

    loop.dispose();
    scroll.dispose();
    particleSystem.dispose();
    network.dispose();
    renderer.dispose();
  };

  window.addEventListener('pagehide', cleanup, { once: true });
  if (import.meta.hot) {
    import.meta.hot.dispose(cleanup);
  }
}

void bootstrap();
