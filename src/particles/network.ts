import * as THREE from 'three';
import vertexShader from '../shaders/network.vert.glsl?raw';
import fragmentShader from '../shaders/network.frag.glsl?raw';
import { clamp, easeOutCubic, smoothstep } from '../utils/easing';
import { curlNoise2D, lerp } from '../utils/math';
import type { SampledParticleData } from './sampleText';
import type { ParticleFrameParams } from './particleSystem';

const HASH_SIZE = 4096;
const HASH_MASK = HASH_SIZE - 1;
const MAX_SEGMENTS = 4200;
const MAX_LINKS_PER_PARTICLE = 4;

/**
 * Renders faint dynamic connections (`THREE.LineSegments`) between nearby particles
 * from a ~1,500-particle subset using a zero-allocation 2D spatial hash.
 */
export class ParticleNetwork {
  public readonly lines: THREE.LineSegments;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly linePositions = new Float32Array(MAX_SEGMENTS * 6);
  private readonly lineAlphas = new Float32Array(MAX_SEGMENTS * 2);
  private readonly posAttr: THREE.BufferAttribute;
  private readonly alphaAttr: THREE.BufferAttribute;

  private subsetCount = 0;
  private targetX = new Float32Array(0);
  private targetY = new Float32Array(0);
  private targetZ = new Float32Array(0);
  private startX = new Float32Array(0);
  private startY = new Float32Array(0);
  private startZ = new Float32Array(0);
  private delays = new Float32Array(0);
  private seeds = new Float32Array(0);
  private ambient = new Float32Array(0);

  private posX = new Float32Array(0);
  private posY = new Float32Array(0);
  private posZ = new Float32Array(0);
  private linkCounts = new Uint8Array(0);

  private readonly cellHead = new Int32Array(HASH_SIZE);
  private particleNext = new Int32Array(0);
  private readonly curlScratch = new Float32Array(2);

  constructor(initialData: SampledParticleData) {
    this.geometry = new THREE.BufferGeometry();

    this.posAttr = new THREE.BufferAttribute(this.linePositions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);

    this.alphaAttr = new THREE.BufferAttribute(this.lineAlphas, 1);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aAlpha', this.alphaAttr);
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uGlobalAlpha: { value: 0 },
      },
    });

    this.lines = new THREE.LineSegments(this.geometry, this.material);
    this.lines.frustumCulled = false;

    this.updateData(initialData);
  }

  /**
   * Rebuilds the cached subset arrays when particles are re-sampled on resize.
   */
  public updateData(data: SampledParticleData): void {
    const indices = data.networkIndices;
    const n = indices.length;
    this.subsetCount = n;

    this.targetX = new Float32Array(n);
    this.targetY = new Float32Array(n);
    this.targetZ = new Float32Array(n);
    this.startX = new Float32Array(n);
    this.startY = new Float32Array(n);
    this.startZ = new Float32Array(n);
    this.delays = new Float32Array(n);
    this.seeds = new Float32Array(n);
    this.ambient = new Float32Array(n);

    this.posX = new Float32Array(n);
    this.posY = new Float32Array(n);
    this.posZ = new Float32Array(n);
    this.linkCounts = new Uint8Array(n);
    this.particleNext = new Int32Array(n);

    for (let i = 0; i < n; i++) {
      const idx = indices[i]!;
      const idx3 = idx * 3;
      this.targetX[i] = data.targetPositions[idx3]!;
      this.targetY[i] = data.targetPositions[idx3 + 1]!;
      this.targetZ[i] = data.targetPositions[idx3 + 2]!;
      this.startX[i] = data.startPositions[idx3]!;
      this.startY[i] = data.startPositions[idx3 + 1]!;
      this.startZ[i] = data.startPositions[idx3 + 2]!;
      this.delays[i] = data.delays[idx]!;
      this.seeds[i] = data.seeds[idx]!;
      this.ambient[i] = data.ambient[idx]!;
    }
  }

  public update(params: ParticleFrameParams, viewportWidth: number): void {
    const {
      progress,
      time,
      mouseX,
      mouseY,
      mouseStrength,
      mouseRadius,
      curlScale,
      reducedMotion,
    } = params;

    if (reducedMotion || this.subsetCount === 0) {
      this.material.uniforms['uGlobalAlpha']!.value = 0;
      this.geometry.setDrawRange(0, 0);
      return;
    }

    const conv = clamp((progress - 0.15) / 0.6, 0, 1);
    const formed = clamp((progress - 0.75) / 0.25, 0, 1);

    // Fade network lines in during flight and soften once the name settles
    const fadeIn = smoothstep(0.09, 0.24, progress);
    const flightBell = Math.sin(conv * Math.PI);
    const globalAlpha = fadeIn * (0.045 + 0.22 * flightBell) * (1 - 0.58 * formed);

    this.material.uniforms['uGlobalAlpha']!.value = globalAlpha;

    if (globalAlpha <= 0.002) {
      this.geometry.setDrawRange(0, 0);
      return;
    }

    const maxDist = clamp(viewportWidth * 0.044, 34, 64);
    const maxDistSq = maxDist * maxDist;
    const invCell = 1 / maxDist;

    this.cellHead.fill(-1);
    this.linkCounts.fill(0);

    // 1. Evaluate current positions for the ~1,500 subset and insert into spatial hash
    for (let i = 0; i < this.subsetCount; i++) {
      const delay = this.delays[i]!;
      const seed = this.seeds[i]!;
      const isAmbient = this.ambient[i]!;

      const localT = clamp((conv - delay) / Math.max(1 - delay, 0.001), 0, 1);
      const easedT = easeOutCubic(localT);

      const ambX = isAmbient * Math.sin(time * 0.22 + seed * 62.831853) * 24 * (1 - easedT);
      const ambY = isAmbient * Math.cos(time * 0.18 + seed * 43.982297) * 24 * (1 - easedT);

      const ox = this.startX[i]! + ambX;
      const oy = this.startY[i]! + ambY;
      const oz = this.startZ[i]!;

      const tx = this.targetX[i]!;
      const ty = this.targetY[i]!;
      const tz = this.targetZ[i]!;

      let px = lerp(ox, tx, easedT);
      let py = lerp(oy, ty, easedT);
      const pz = lerp(oz, tz, easedT);

      // In-flight curl noise drift matching vertex shader
      const flightWeight = Math.sin(localT * Math.PI);
      if (flightWeight > 0.0001) {
        curlNoise2D(px * 0.003 + time * 0.075, py * 0.003 + seed * 11.37, this.curlScratch);
        const amp = curlScale * flightWeight * (0.55 + 0.75 * seed);
        px += this.curlScratch[0]! * amp;
        py += this.curlScratch[1]! * amp;
      }

      // Settled shimmer
      const settled = smoothstep(0.84, 1.0, localT);
      if (settled > 0.0001) {
        const breathAmp = (0.28 + 0.32 * formed) * settled;
        px += Math.cos(time * 0.85 + seed * 19.31 + ty * 0.015) * breathAmp;
        py += Math.sin(time * 1.12 + seed * 27.17 + tx * 0.012) * breathAmp;
      }

      // Interactive cursor repulsion
      if (mouseStrength > 0.001) {
        const dx = px - mouseX;
        const dy = py - mouseY;
        const distSq = dx * dx + dy * dy;
        if (distSq < mouseRadius * mouseRadius && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / mouseRadius;
          const push = falloff * falloff * (26 + 18 * settled) * mouseStrength;
          const nx = dx / dist;
          const ny = dy / dist;
          const swirl = 0.2 * (seed - 0.5);
          px += (nx - ny * swirl) * push;
          py += (ny + nx * swirl) * push;
        }
      }

      this.posX[i] = px;
      this.posY[i] = py;
      this.posZ[i] = pz;

      const cx = Math.floor(px * invCell);
      const cy = Math.floor(py * invCell);
      const hash = ((cx * 73856093) ^ (cy * 19349663)) & HASH_MASK;
      this.particleNext[i] = this.cellHead[hash]!;
      this.cellHead[hash] = i;
    }

    // 2. Query 3x3 neighboring hash cells and emit distance-faded LineSegments
    let segmentCount = 0;

    for (let i = 0; i < this.subsetCount && segmentCount < MAX_SEGMENTS; i++) {
      if (this.linkCounts[i]! >= MAX_LINKS_PER_PARTICLE) {
        continue;
      }

      const ax = this.posX[i]!;
      const ay = this.posY[i]!;
      const az = this.posZ[i]!;
      const cx = Math.floor(ax * invCell);
      const cy = Math.floor(ay * invCell);

      for (let oy = -1; oy <= 1 && segmentCount < MAX_SEGMENTS; oy++) {
        for (let ox = -1; ox <= 1 && segmentCount < MAX_SEGMENTS; ox++) {
          const hash = (((cx + ox) * 73856093) ^ ((cy + oy) * 19349663)) & HASH_MASK;
          let j = this.cellHead[hash]!;

          while (j !== -1 && segmentCount < MAX_SEGMENTS) {
            if (j > i && this.linkCounts[j]! < MAX_LINKS_PER_PARTICLE) {
              const bx = this.posX[j]!;
              const by = this.posY[j]!;
              const dx = bx - ax;
              const dy = by - ay;
              const distSq = dx * dx + dy * dy;

              if (distSq < maxDistSq && distSq > 4.0) {
                const dist = Math.sqrt(distSq);
                const alpha = 1 - dist / maxDist;
                const vOffset = segmentCount * 6;
                const aOffset = segmentCount * 2;

                this.linePositions[vOffset] = ax;
                this.linePositions[vOffset + 1] = ay;
                this.linePositions[vOffset + 2] = az;
                this.linePositions[vOffset + 3] = bx;
                this.linePositions[vOffset + 4] = by;
                this.linePositions[vOffset + 5] = this.posZ[j]!;

                this.lineAlphas[aOffset] = alpha;
                this.lineAlphas[aOffset + 1] = alpha;

                segmentCount++;
                this.linkCounts[i] = this.linkCounts[i]! + 1;
                this.linkCounts[j] = this.linkCounts[j]! + 1;

                if (this.linkCounts[i]! >= MAX_LINKS_PER_PARTICLE) {
                  break;
                }
              }
            }
            j = this.particleNext[j]!;
          }
          if (this.linkCounts[i]! >= MAX_LINKS_PER_PARTICLE) {
            break;
          }
        }
      }
    }

    this.posAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
    this.geometry.setDrawRange(0, segmentCount * 2);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
