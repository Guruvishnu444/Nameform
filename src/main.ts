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
import { clamp, damp, easeOutCubic } from './utils/easing';

const DISPLAY_NAME = 'GURUVISHNU S';
const RESIZE_DEBOUNCE_MS = 180;
const INTRO_DURATION_SEC = 1.5;
const SHOCK_DURATION_SEC = 1.2;
const MAX_PARALLAX_RAD = (4 * Math.PI) / 180;

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('webgl-canvas');
  const spacer = document.querySelector<HTMLElement>('.scroll-spacer');
  const cursorDot = document.querySelector<HTMLElement>('.cursor-dot');
  const cursorRing = document.querySelector<HTMLElement>('.cursor-ring');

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

  renderer.fieldGroup.add(particleSystem.points);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  let isReducedMotion = reducedMotionQuery.matches;

  // Smoothed scroll, pointer, shockwave, parallax, and custom cursor state
  let dampedProgress = isReducedMotion ? 1 : scroll.getTargetProgress();
  let targetMouseX = 0;
  let targetMouseY = 0;
  let targetMouseStrength = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseStrength = 0;

  let shockOriginX = 0;
  let shockOriginY = 0;
  let shockAge = 99;

  let tiltX = 0;
  let tiltY = 0;

  let cursorClientX = renderer.width * 0.5;
  let cursorClientY = renderer.height * 0.5;
  let ringClientX = cursorClientX;
  let ringClientY = cursorClientY;
  let cursorVisible = false;
  let cursorPressed = false;
  let ringScale = 1;

  const setCursorVisibility = (visible: boolean): void => {
    cursorVisible = visible;
    if (!cursorDot || !cursorRing) {
      return;
    }
    const opacity = visible ? '1' : '0';
    cursorDot.style.opacity = opacity;
    cursorRing.style.opacity = opacity;
  };

  const toWorldCoords = (clientX: number, clientY: number): [number, number] => [
    clientX - renderer.width * 0.5,
    renderer.height * 0.5 - clientY,
  ];

  const handlePointerMove = (event: PointerEvent): void => {
    const [wx, wy] = toWorldCoords(event.clientX, event.clientY);

    if (event.pointerType === 'touch') {
      setCursorVisibility(false);
      if (!isReducedMotion) {
        targetMouseX = wx;
        targetMouseY = wy;
        targetMouseStrength = 1;
      }
      return;
    }

    if (finePointerQuery.matches) {
      cursorClientX = event.clientX;
      cursorClientY = event.clientY;
      if (!cursorVisible) {
        ringClientX = cursorClientX;
        ringClientY = cursorClientY;
        setCursorVisibility(true);
      }
      if (isReducedMotion) {
        updateCursorDom(0);
      }
    }

    if (!isReducedMotion) {
      targetMouseX = wx;
      targetMouseY = wy;
      targetMouseStrength = 1;
    }
  };

  const handlePointerDown = (event: PointerEvent): void => {
    const [wx, wy] = toWorldCoords(event.clientX, event.clientY);

    if (event.pointerType === 'touch') {
      setCursorVisibility(false);
    } else if (finePointerQuery.matches) {
      cursorClientX = event.clientX;
      cursorClientY = event.clientY;
      cursorPressed = true;
      if (!cursorVisible) {
        ringClientX = cursorClientX;
        ringClientY = cursorClientY;
        setCursorVisibility(true);
      }
    }

    if (isReducedMotion) {
      return;
    }

    targetMouseX = wx;
    targetMouseY = wy;
    targetMouseStrength = 1;

    shockOriginX = wx;
    shockOriginY = wy;
    shockAge = 0;
  };

  const handlePointerUp = (event: PointerEvent): void => {
    cursorPressed = false;
    if (event.pointerType === 'touch') {
      targetMouseStrength = 0;
    }
  };

  const handlePointerLeave = (): void => {
    targetMouseStrength = 0;
    cursorPressed = false;
    setCursorVisibility(false);
  };

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerdown', handlePointerDown, { passive: true });
  window.addEventListener('pointerup', handlePointerUp, { passive: true });
  window.addEventListener('pointercancel', handlePointerUp, { passive: true });
  window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
  window.addEventListener('blur', handlePointerLeave, { passive: true });

  const updateCursorDom = (dtSec: number): void => {
    if (!cursorDot || !cursorRing || !cursorVisible) {
      return;
    }

    if (isReducedMotion || dtSec === 0) {
      ringClientX = cursorClientX;
      ringClientY = cursorClientY;
      ringScale = cursorPressed ? 0.78 : 1;
    } else {
      ringClientX = damp(ringClientX, cursorClientX, 12, dtSec);
      ringClientY = damp(ringClientY, cursorClientY, 12, dtSec);
      ringScale = damp(ringScale, cursorPressed ? 0.78 : 1, 14, dtSec);
    }

    cursorDot.style.transform = `translate3d(${cursorClientX}px, ${cursorClientY}px, 0) translate(-50%, -50%)`;
    cursorRing.style.transform = `translate3d(${ringClientX}px, ${ringClientY}px, 0) translate(-50%, -50%) scale(${ringScale.toFixed(3)})`;
  };

  const loop = new AnimationLoop((nowMs, elapsedSec, dtSec) => {
    let intro = 1;

    if (isReducedMotion) {
      dampedProgress = 1;
      mouseStrength = 0;
      shockAge = 99;
      tiltX = 0;
      tiltY = 0;
    } else {
      scroll.raf(nowMs);
      dampedProgress = damp(dampedProgress, scroll.getTargetProgress(), 7.5, dtSec);
      intro = easeOutCubic(clamp(elapsedSec / INTRO_DURATION_SEC, 0, 1));

      mouseX = damp(mouseX, targetMouseX, 12, dtSec);
      mouseY = damp(mouseY, targetMouseY, 12, dtSec);
      const strengthLambda = targetMouseStrength > mouseStrength ? 8.5 : 4.2;
      mouseStrength = damp(mouseStrength, targetMouseStrength, strengthLambda, dtSec);

      if (shockAge < SHOCK_DURATION_SEC) {
        shockAge += dtSec;
      }

      // Subtle damped 3D parallax tilt following cursor (max ~4 deg)
      const normX = clamp(mouseX / Math.max(renderer.width * 0.5, 1), -1, 1);
      const normY = clamp(mouseY / Math.max(renderer.height * 0.5, 1), -1, 1);
      const targetTiltY = normX * MAX_PARALLAX_RAD * mouseStrength;
      const targetTiltX = -normY * MAX_PARALLAX_RAD * mouseStrength;
      tiltX = damp(tiltX, targetTiltX, 5.5, dtSec);
      tiltY = damp(tiltY, targetTiltY, 5.5, dtSec);
    }

    renderer.fieldGroup.rotation.set(tiltX, tiltY, 0);
    updateCursorDom(dtSec);

    const mouseRadius = clamp(renderer.width * 0.085, 72, 130);
    const shockMaxRadius = clamp(Math.max(renderer.width, renderer.height) * 0.44, 240, 520);
    const curlScale = clamp(Math.min(renderer.width, renderer.height) * 0.08, 28, 72);

    const frameParams = {
      progress: dampedProgress,
      time: elapsedSec,
      intro,
      pixelRatio: renderer.pixelRatio,
      viewportHalfW: renderer.width * 0.5,
      mouseX,
      mouseY,
      mouseStrength,
      mouseRadius,
      shockOriginX,
      shockOriginY,
      shockAge,
      shockMaxRadius,
      curlScale,
      reducedMotion: isReducedMotion,
    };

    particleSystem.update(frameParams);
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
    window.removeEventListener('pointerdown', handlePointerDown);
    window.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('pointercancel', handlePointerUp);
    window.removeEventListener('pointerleave', handlePointerLeave);
    window.removeEventListener('blur', handlePointerLeave);
    reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);

    loop.dispose();
    scroll.dispose();
    particleSystem.dispose();
    renderer.dispose();
  };

  window.addEventListener('pagehide', cleanup, { once: true });
  if (import.meta.hot) {
    import.meta.hot.dispose(cleanup);
  }
}

void bootstrap();
