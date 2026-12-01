precision highp float;

in float vAlpha;
in float vBrightness;
in float vGlow;
in float vPointSize;

out vec4 fragColor;

void main() {
  if (vAlpha <= 0.002) {
    discard;
  }

  vec2 centered = gl_PointCoord - 0.5;
  float dist = length(centered);

  // Keep tiny 1px points crisp while giving 1.5-2.4px points a soft circular dust edge
  float edgeMask = smoothstep(0.52, 0.04, dist);
  float subPixelGuard = mix(1.0, edgeMask, smoothstep(1.15, 2.2, vPointSize));

  // Subtle soft shader-only glow halo when name enters the 75%..100% glow phase
  float halo = exp(-dist * dist * 8.5) * 0.34 * vGlow;
  float alpha = vAlpha * clamp(subPixelGuard + halo, 0.0, 1.0);

  if (alpha <= 0.002) {
    discard;
  }

  // Strictly grayscale (white to light gray)
  float lum = clamp(vBrightness, 0.0, 1.0);
  fragColor = vec4(vec3(lum), alpha);
}
