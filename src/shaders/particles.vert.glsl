precision highp float;

// Built-in Three.js GLSL3 vertex attributes & matrices are injected automatically:
// in vec3 position; (target position on "GURUVISHNU S")
// uniform mat4 modelViewMatrix;
// uniform mat4 projectionMatrix;

in vec3 aStartPos;
in float aDelay;
in float aSize;
in float aBrightness;
in float aSeed;
in float aAmbient;

uniform float uProgress;
uniform float uTime;
uniform float uPixelRatio;
uniform float uMouseRadius;
uniform float uMouseStrength;
uniform float uCurlScale;
uniform float uReducedMotion;
uniform vec2 uMouse;

out float vAlpha;
out float vBrightness;
out float vGlow;
out float vPointSize;

// --- Ashima 2D Simplex Noise ---
vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec2 mod289(vec2 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec3 permute(vec3 x) {
  return mod289(((x * 34.0) + 10.0) * x);
}

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,  // (3.0 - sqrt(3.0)) / 6.0
    0.366025403784439,  // 0.5 * (sqrt(3.0) - 1.0)
    -0.577350269189626, // -1.0 + 2.0 * C.x
    0.024390243902439   // 1.0 / 41.0
  );

  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);

  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;

  i = mod289(i);
  vec3 p = permute(
    permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0)
  );

  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;

  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;

  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);

  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

vec2 curlNoise(vec2 p) {
  const float eps = 0.05;
  float n1 = snoise(vec2(p.x, p.y + eps));
  float n2 = snoise(vec2(p.x, p.y - eps));
  float n3 = snoise(vec2(p.x + eps, p.y));
  float n4 = snoise(vec2(p.x - eps, p.y));
  return vec2((n1 - n2) / (2.0 * eps), -(n3 - n4) / (2.0 * eps));
}

float easeOutCubic(float t) {
  float inv = 1.0 - clamp(t, 0.0, 1.0);
  return 1.0 - inv * inv * inv;
}

void main() {
  float activeMotion = 1.0 - uReducedMotion;

  // Scroll phases:
  // 0.00 -> 0.15 : almost empty, faint drifting dust
  // 0.15 -> 0.75 : convergence from all four edges
  // 0.75 -> 1.00 : name fully formed, shimmer + slow glow
  float conv = clamp((uProgress - 0.15) / 0.60, 0.0, 1.0);
  float formed = clamp((uProgress - 0.75) / 0.25, 0.0, 1.0);

  // Per-particle staggered flight progress
  float localT = clamp((conv - aDelay) / max(1.0 - aDelay, 0.001), 0.0, 1.0);
  if (uReducedMotion > 0.5) {
    localT = 1.0;
    formed = 1.0;
  }

  float easedT = easeOutCubic(localT);

  // Ambient dust motes drift slowly inside the viewport before convergence begins
  vec2 ambientDrift = vec2(
    sin(uTime * 0.22 + aSeed * 62.831853),
    cos(uTime * 0.18 + aSeed * 43.982297)
  ) * 24.0 * activeMotion * (1.0 - easedT);

  vec3 originPos = aStartPos + vec3(ambientDrift * aAmbient, 0.0);

  // Interpolate from edge (or ambient origin) to target letter pixel
  vec3 pos = mix(originPos, position, easedT);

  // Curl-noise drift peaking mid-flight and vanishing cleanly at both endpoints
  float flightBell = sin(localT * 3.14159265) * activeMotion;
  vec2 noiseCoord = pos.xy * 0.003 + vec2(uTime * 0.075, aSeed * 11.37);
  vec2 curl = curlNoise(noiseCoord);
  pos.xy += curl * uCurlScale * flightBell * (0.55 + 0.75 * aSeed);

  // Subtle breathing shimmer once settled on the name
  float settled = smoothstep(0.84, 1.0, localT);
  float breathAmp = (0.28 + 0.32 * formed) * settled * activeMotion;
  pos.x += cos(uTime * 0.85 + aSeed * 19.31 + position.y * 0.015) * breathAmp;
  pos.y += sin(uTime * 1.12 + aSeed * 27.17 + position.x * 0.012) * breathAmp;

  // Interactive cursor repulsion with smooth quadratic falloff
  if (uMouseStrength > 0.001 && activeMotion > 0.5) {
    vec2 toParticle = pos.xy - uMouse;
    float dist = length(toParticle);
    if (dist < uMouseRadius && dist > 0.0001) {
      float falloff = 1.0 - dist / uMouseRadius;
      float push = falloff * falloff * (26.0 + 18.0 * settled) * uMouseStrength;
      vec2 dir = toParticle / dist;
      vec2 tangent = vec2(-dir.y, dir.x);
      pos.xy += (dir + tangent * 0.2 * (aSeed - 0.5)) * push;
    }
  }

  // Alpha orchestration across phases
  float ambientAlpha = aAmbient * (0.14 + 0.08 * sin(uTime * 0.55 + aSeed * 25.13) * activeMotion);
  float flightAlpha = smoothstep(0.0, 0.14, localT);
  float baseAlpha = max(ambientAlpha * (1.0 - localT), flightAlpha);

  // Subtle shimmer & slow glow in 75%..100%
  float shimmer = 1.0 + 0.12 * sin(uTime * 1.4 + aSeed * 31.4159 + position.x * 0.01) * settled * activeMotion;
  float glowPulse = 1.0 + 0.22 * formed * (0.7 + 0.3 * sin(uTime * 0.7) * activeMotion);

  vAlpha = clamp(baseAlpha * mix(0.82, 1.0, settled), 0.0, 1.0);
  vBrightness = clamp(aBrightness * shimmer * glowPulse, 0.35, 1.25);
  vGlow = formed;

  // Particle size: 1 to 2 CSS px with gentle glow expansion when fully formed
  float pointCssSize = aSize * (1.0 + 0.2 * formed);
  float finalPointSize = clamp(pointCssSize, 1.0, 2.4) * uPixelRatio;
  vPointSize = finalPointSize;

  gl_PointSize = finalPointSize;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
