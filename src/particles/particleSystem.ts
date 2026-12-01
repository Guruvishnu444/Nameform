import * as THREE from 'three';
import vertexShader from '../shaders/particles.vert.glsl?raw';
import fragmentShader from '../shaders/particles.frag.glsl?raw';
import type { SampledParticleData } from './sampleText';

export interface ParticleFrameParams {
  progress: number;
  time: number;
  pixelRatio: number;
  mouseX: number;
  mouseY: number;
  mouseStrength: number;
  mouseRadius: number;
  curlScale: number;
  reducedMotion: boolean;
}

/**
 * Manages the GPU `THREE.Points` particle system and its custom GLSL3 shader uniforms.
 */
export class ParticleSystem {
  public readonly points: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  constructor(initialData: SampledParticleData, pixelRatio: number) {
    this.geometry = this.buildGeometry(initialData);

    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uMouseStrength: { value: 0 },
        uMouseRadius: { value: 110 },
        uCurlScale: { value: 55 },
        uReducedMotion: { value: 0 },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  private buildGeometry(data: SampledParticleData): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.targetPositions, 3));
    geometry.setAttribute('aStartPos', new THREE.BufferAttribute(data.startPositions, 3));
    geometry.setAttribute('aDelay', new THREE.BufferAttribute(data.delays, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));
    geometry.setAttribute('aBrightness', new THREE.BufferAttribute(data.brightness, 1));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(data.seeds, 1));
    geometry.setAttribute('aAmbient', new THREE.BufferAttribute(data.ambient, 1));
    return geometry;
  }

  /**
   * Swaps sampled particle buffers on viewport resize while disposing the previous geometry.
   */
  public updateData(data: SampledParticleData): void {
    const nextGeometry = this.buildGeometry(data);
    this.points.geometry = nextGeometry;
    this.geometry.dispose();
    this.geometry = nextGeometry;
  }

  public update(params: ParticleFrameParams): void {
    const u = this.material.uniforms;
    u['uProgress']!.value = params.progress;
    u['uTime']!.value = params.time;
    u['uPixelRatio']!.value = params.pixelRatio;
    (u['uMouse']!.value as THREE.Vector2).set(params.mouseX, params.mouseY);
    u['uMouseStrength']!.value = params.mouseStrength;
    u['uMouseRadius']!.value = params.mouseRadius;
    u['uCurlScale']!.value = params.curlScale;
    u['uReducedMotion']!.value = params.reducedMotion ? 1 : 0;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
