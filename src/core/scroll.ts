import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Bridges Lenis smooth scrolling with GSAP ScrollTrigger to map page scroll
 * across the 400vh spacer into a normalized [0, 1] progress value.
 */
export class ScrollController {
  private readonly lenis: Lenis;
  private readonly tween: gsap.core.Tween;
  private readonly state = { progress: 0 };
  private readonly onLenisScroll: () => void;

  constructor(spacer: HTMLElement) {
    this.lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.15,
    });

    this.onLenisScroll = () => {
      ScrollTrigger.update();
    };
    this.lenis.on('scroll', this.onLenisScroll);

    this.tween = gsap.to(this.state, {
      progress: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: spacer,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
      },
    });
  }

  public getTargetProgress(): number {
    return this.state.progress;
  }

  public raf(timeMs: number): void {
    this.lenis.raf(timeMs);
  }

  public refresh(): void {
    this.lenis.resize();
    ScrollTrigger.refresh();
  }

  public dispose(): void {
    this.lenis.off('scroll', this.onLenisScroll);
    this.tween.scrollTrigger?.kill();
    this.tween.kill();
    this.lenis.destroy();
  }
}
