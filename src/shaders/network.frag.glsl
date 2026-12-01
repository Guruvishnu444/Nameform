precision highp float;

in float vLineAlpha;

out vec4 fragColor;

void main() {
  if (vLineAlpha <= 0.002) {
    discard;
  }
  // Strictly grayscale thin network filaments
  fragColor = vec4(vec3(0.92), vLineAlpha);
}
