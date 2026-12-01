import * as THREE from 'three';

/**
 * Encapsulates the WebGL2 Three.js renderer, scene, parallax field group,
 * and viewport-aligned orthographic camera.
 */
export class SceneRenderer {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly fieldGroup: THREE.Group;
  public readonly camera: THREE.OrthographicCamera;
  public readonly isWebGL2: boolean;

  public width: number;
  public height: number;
  public pixelRatio: number;

  private readonly onContextLost: (event: Event) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    const gl2 = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: (gl2 ?? undefined) as WebGLRenderingContext | undefined,
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    this.isWebGL2 = this.renderer.capabilities.isWebGL2;
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);

    this.fieldGroup = new THREE.Group();
    this.scene.add(this.fieldGroup);

    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;
    this.camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, -500, 500);
    this.camera.position.set(0, 0, 100);

    this.onContextLost = (event: Event) => {
      event.preventDefault();
    };
    this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.dispose();
  }
}
