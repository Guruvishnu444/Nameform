precision highp float;

in float aAlpha;

uniform float uGlobalAlpha;

out float vLineAlpha;

void main() {
  vLineAlpha = aAlpha * uGlobalAlpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
