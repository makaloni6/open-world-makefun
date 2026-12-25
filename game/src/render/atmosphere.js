// The light every shader shares: sun, sky, haze, shadows and the Grey that lies over unlit country.
export const SUN_DIRECTION = [-0.606, 0.532, 0.591];
export const MAX_LAMPS = 6;

export const ATMOSPHERE_GLSL = `
uniform mat4 uViewProjection;
uniform vec3 uEye;
uniform vec3 uSun;
uniform float uTime;
uniform float uDawn;
uniform vec3 uLit[${MAX_LAMPS}];
uniform mat4 uShadowMatrix;
uniform sampler2DShadow uShadow;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float softNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}

// 1 where a lamp has given a place its colour back, 0 where the Grey still lies.
float restored(vec2 p) {
  float lit = 0.0;
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    float r = uLit[i].z;
    if (r > 1.0) lit = max(lit, smoothstep(r, r - 55.0, distance(p, uLit[i].xy)));
  }
  return lit;
}
// The bright rim of a colour wave as it rolls outward from a lamp just lit.
float waveFront(vec2 p) {
  float rim = 0.0;
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    float r = uLit[i].z;
    float moving = fract(r);
    if (r > 1.0 && moving > 0.001) rim = max(rim, smoothstep(16.0, 0.0, abs(distance(p, uLit[i].xy) - r + 26.0)));
  }
  return rim;
}
// Where colour stops: a thin warm seam that stays on the ground around every burning lamp's country.
float seam(float lit) { return lit * (1.0 - lit) * 4.0; }

vec3 skyBase(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  vec3 zenith = mix(vec3(0.20, 0.27, 0.46), vec3(0.075, 0.26, 0.66), uDawn);
  vec3 middle = mix(vec3(0.44, 0.47, 0.62), vec3(0.30, 0.58, 0.86), uDawn);
  vec3 horizon = mix(vec3(0.66, 0.69, 0.80), vec3(1.0, 0.86, 0.70), uDawn);
  vec3 c = mix(horizon, middle, smoothstep(0.0, 0.20, up));
  c = mix(c, zenith, smoothstep(0.12, 0.75, up));
  float s = max(dot(d, uSun), 0.0);
  return c + vec3(1.0, 0.62, 0.30) * (pow(s, 5.0) * 0.22 + pow(s, 48.0) * 0.5);
}

float sunlight(vec3 p, vec3 n) {
  vec4 s = uShadowMatrix * vec4(p + n * 0.22, 1.0);
  vec3 c = s.xyz * 0.5 + 0.5;
  if (c.x < 0.01 || c.y < 0.01 || c.x > 0.99 || c.y > 0.99 || c.z > 1.0) return 1.0;
  float shade = 0.0;
  const float t = 1.0 / 2048.0;
  shade += texture(uShadow, vec3(c.xy + vec2(-0.6, -0.6) * t, c.z - 0.0009));
  shade += texture(uShadow, vec3(c.xy + vec2(0.8, -0.5) * t, c.z - 0.0009));
  shade += texture(uShadow, vec3(c.xy + vec2(-0.5, 0.9) * t, c.z - 0.0009));
  shade += texture(uShadow, vec3(c.xy + vec2(0.7, 0.7) * t, c.z - 0.0009));
  vec2 rim = smoothstep(vec2(0.0), vec2(0.08), c.xy) * smoothstep(vec2(1.0), vec2(0.92), c.xy);
  return mix(1.0, shade * 0.25, rim.x * rim.y);
}

vec3 daylight(vec3 albedo, vec3 n, float sun, float softness) {
  float facing = clamp((dot(n, uSun) + softness) / (1.0 + softness), 0.0, 1.0);
  vec3 sunColour = mix(vec3(1.7, 1.38, 1.22), vec3(2.42, 1.98, 1.44), uDawn);
  vec3 skyColour = mix(vec3(0.42, 0.46, 0.62), vec3(0.40, 0.55, 0.80), uDawn);
  vec3 earth = vec3(0.34, 0.27, 0.22);
  vec3 ambient = mix(earth, skyColour, n.y * 0.5 + 0.5);
  return albedo * (ambient + sunColour * facing * sun);
}

// Everything solid ends here: drain unlit country to grey, then lay distance over it.
// Glow is light of its own; vivid things keep their colour even in the Grey.
vec3 intoTheAir(vec3 colour, vec3 p, float glow, float vivid) {
  float lit = restored(p.xz);
  float grey = dot(colour, vec3(0.30, 0.55, 0.15));
  vec3 drained = mix(vec3(grey) * vec3(0.70, 0.77, 0.98), colour, 0.07);
  colour = max(mix(vec3(grey), colour, 1.0 + 0.06 * lit), vec3(0.0)) * (1.0 + 0.06 * lit);
  colour = mix(drained, colour, max(lit, max(glow, vivid)));
  colour += vec3(1.6, 1.0, 0.45) * waveFront(p.xz) * 0.55;
  colour += vec3(1.0, 0.62, 0.24) * pow(seam(lit), 5.0) * 0.16;
  vec3 ray = p - uEye;
  float distanceAway = length(ray);
  vec3 direction = ray / max(distanceAway, 0.001);
  float thickness = distanceAway * mix(0.00052, 0.00033, max(lit, uDawn * 0.6)) * mix(1.25, 0.72, smoothstep(0.0, 130.0, p.y));
  float haze = 1.0 - exp(-thickness * sqrt(min(thickness, 1.6)) * 1.35);
  vec3 air = skyBase(normalize(vec3(direction.x, max(direction.y, 0.015), direction.z)));
  return mix(colour, air, clamp(haze, 0.0, 0.97) * (1.0 - glow * 0.6));
}
`;

/** Set the uniforms declared above on the program in use. */
export function bindAtmosphere(gl, at, frame) {
  gl.uniformMatrix4fv(at.uViewProjection, false, frame.viewProjection);
  gl.uniform3fv(at.uEye, frame.eye);
  if (at.uSun) gl.uniform3fv(at.uSun, SUN_DIRECTION);
  if (at.uTime) gl.uniform1f(at.uTime, frame.time);
  if (at.uDawn) gl.uniform1f(at.uDawn, frame.dawn);
  if (at.uLit) gl.uniform3fv(at.uLit, frame.litCircles);
  if (at.uShadowMatrix) gl.uniformMatrix4fv(at.uShadowMatrix, false, frame.shadowMatrix);
  if (at.uShadow) gl.uniform1i(at.uShadow, 7);
}
