// What things are made of. Every pigment used in the models has a finish: stone is coursed, roofs are tiled, brass
// shines, windows are leaded. The models only name colours; this file decides how each one takes the light.
export const SURFACE = {
  PLAIN: 0, STONE: 1, ASHLAR: 2, TILE: 3, TIMBER: 4, PLANK: 5, PLASTER: 6, BRASS: 7, GLASS: 8, GLAZE: 9, LEAF: 10, BRICK: 11,
};

const PIGMENTS = {
  STONE: [0x9a9088, 0x8a7f78, 0x8f8a92, 0x8d8890, 0x7f7a80, 0xcbbfae, 0x9d9289, 0xb9ab97],
  ASHLAR: [0xf2e8d2, 0xcdbfa6, 0xe3c49c, 0xc9a47c, 0x8a8592, 0xe9e4ee, 0xd3c3a4, 0xb09f84, 0xe9dfc8, 0xc2b69c, 0x8f93a6, 0x7c8096],
  TILE: [0xc4553d, 0xb84a36, 0x2f7f86, 0xc98a3f, 0x566a8c, 0x2a7f88, 0x3f5f8a, 0x486b98, 0xb8472f],
  TIMBER: [0x6e4c38, 0x4d3428, 0x6e4730, 0x5a3d2d, 0x6f5340, 0xb87843, 0x7a5538, 0x6f5545, 0x8a6b54],
  PLANK: [0xb58d62, 0xa27b53, 0x7b5c43, 0xb98a58, 0x9a6a44, 0x8a6240],
  PLASTER: [0xf0e2c6, 0xf3e6cb, 0xf6d9b0, 0xe9c9b4, 0xdfe3d2, 0xf4ead4],
  BRASS: [0xd9a441, 0xe0aa3e],
  GLASS: [0xffc870, 0xffcf7a, 0xffd27a],
  GLAZE: [0xe8604a, 0xfbf4e6, 0x1f8f97, 0x2a8f98, 0x23808a, 0x5fb0c0, 0x2d3a48],
  BRICK: [0xa8593f, 0x94503c],
};

const finishes = new Map(Object.entries(PIGMENTS).flatMap(([name, hues]) => hues.map((hue) => [hue, SURFACE[name]])));

/** The finish a pigment has unless a model asks for another. */
export const finishOf = (hue) => finishes.get(hue) ?? SURFACE.PLAIN;

/**
 * GLSL: given where a point lies on its face (metres across, metres up), work the pattern of its material into the
 * colour, lean the normal with it, and say how glossy and how metallic it is. Patterns fade before they can shimmer.
 */
export const SURFACE_GLSL = `
struct Finish { vec3 colour; vec2 lean; float gloss; float metal; };

// Blocks laid in staggered courses: x, y inside the block, then two random numbers for it.
vec4 courses(vec2 q, vec2 size) {
  float row = floor(q.y / size.y);
  float shift = hash21(vec2(row, 7.3));
  float column = floor(q.x / size.x + shift);
  vec2 id = vec2(column, row);
  return vec4(fract(q.x / size.x + shift), fract(q.y / size.y), hash21(id + 3.1), hash21(id.yx + 17.7));
}

float shown(float grain, float cell) { return 1.0 - smoothstep(0.22, 0.62, grain / cell); }

Finish masonry(vec3 c, vec2 q, vec2 size, float joint, float grain) {
  float see = shown(grain, size.y);
  vec4 b = courses(q, size);
  vec2 edge = min(b.xy, 1.0 - b.xy) * size;
  float face = smoothstep(0.0, joint, min(edge.x, edge.y));
  vec2 lean = vec2(smoothstep(joint * 2.2, 0.0, edge.x) * sign(b.x - 0.5), smoothstep(joint * 2.2, 0.0, edge.y) * sign(b.y - 0.5)) * 0.55;
  lean += (vec2(b.z, b.w) - 0.5) * 0.16;
  float wear = softNoise(q * 3.1) * 0.6 + softNoise(q * 9.0) * 0.4;
  vec3 stone = c * (0.80 + 0.34 * b.z) * mix(vec3(1.0), vec3(1.05, 0.99, 0.90), b.w) * (0.86 + 0.28 * wear);
  return Finish(mix(c, mix(c * 0.52, stone, face), see), lean * see, 0.10 * face, 0.0);
}

Finish tiles(vec3 c, vec2 q, float grain) {
  vec2 size = vec2(0.34, 0.30);
  float see = shown(grain, size.y);
  float row = floor(q.y / size.y);
  float x = q.x / size.x + 0.5 * mod(row, 2.0);
  vec2 id = vec2(floor(x), row);
  vec2 f = vec2(fract(x), fract(q.y / size.y));
  // Each tile has a rounded foot that throws a line of shade on the row beneath.
  float foot = 0.22 * pow(abs(f.x - 0.5) * 2.0, 2.4);
  float lip = smoothstep(foot + 0.02, foot + 0.16, f.y);
  float under = smoothstep(1.0, 0.72, f.y);
  float each = hash21(id + 5.0);
  float seam = smoothstep(0.0, 0.10, min(f.x, 1.0 - f.x));
  vec3 fired = c * (0.74 + 0.48 * each) * mix(vec3(1.0), vec3(1.14, 1.0, 0.82), hash21(id.yx + 2.0) * 0.7);
  fired *= mix(0.50, 1.0, lip) * mix(0.66, 1.0, under) * mix(0.70, 1.0, seam);
  vec2 lean = vec2((f.x - 0.5) * 0.62, (0.5 - f.y) * 0.24) + (vec2(each, hash21(id + 9.0)) - 0.5) * 0.13;
  return Finish(mix(c * 0.86, fired, see), lean * see, 0.62 * mix(0.6, lip * seam, see), 0.0);
}

Finish wood(vec3 c, vec2 q, float grain, float boards) {
  float see = shown(grain, 0.2);
  float board = floor(q.x / 0.24);
  float streak = softNoise(vec2(q.x * 26.0, q.y * 1.7 + board * 5.0)) * 0.6 + softNoise(vec2(q.x * 9.0, q.y * 0.8)) * 0.4;
  float gap = mix(1.0, smoothstep(0.0, 0.08, min(fract(q.x / 0.24), 1.0 - fract(q.x / 0.24))), boards);
  float each = mix(1.0, 0.82 + 0.36 * hash21(vec2(board, 4.0)), boards);
  return Finish(c * mix(1.0, (0.70 + 0.60 * streak) * each * mix(0.45, 1.0, gap), see), vec2((streak - 0.5) * 0.25, 0.0) * see, 0.16, 0.0);
}

Finish finishAt(int kind, vec3 c, vec2 q, vec3 p, float grain) {
  if (kind == ${SURFACE.STONE}) return masonry(c, q, vec2(0.62, 0.36), 0.035, grain);
  if (kind == ${SURFACE.ASHLAR}) return masonry(c, q, vec2(1.9, 0.95), 0.05, grain);
  if (kind == ${SURFACE.BRICK}) return masonry(c, q, vec2(0.36, 0.14), 0.018, grain);
  if (kind == ${SURFACE.TILE}) return tiles(c, q, grain);
  if (kind == ${SURFACE.TIMBER}) return wood(c, q, grain, 0.0);
  if (kind == ${SURFACE.PLANK}) return wood(c, q, grain, 1.0);
  if (kind == ${SURFACE.PLASTER}) {
    float stain = softNoise(q * 0.9 + 3.0) * 0.55 + softNoise(q * 4.2) * 0.3 + softNoise(q * 17.0) * 0.15;
    vec2 trowel = vec2(softNoise(q * 6.0) - 0.5, softNoise(q * 6.0 + 40.0) - 0.5) * 0.16 * shown(grain, 0.2);
    return Finish(c * (0.84 + 0.28 * stain), trowel, 0.05, 0.0);
  }
  if (kind == ${SURFACE.BRASS}) return Finish(c * (0.92 + 0.16 * softNoise(q * 5.0)), (vec2(softNoise(q * 3.0), softNoise(q * 3.0 + 9.0)) - 0.5) * 0.12, 0.95, 1.0);
  if (kind == ${SURFACE.GLASS}) {
    float see = shown(grain, 0.24);
    vec2 pane = abs(fract(q / vec2(0.26, 0.32)) - 0.5);
    float lead = smoothstep(0.43, 0.47, max(pane.x, pane.y));
    return Finish(c * mix(1.0, 0.16, lead * see), (vec2(hash21(floor(q / vec2(0.26, 0.32))), hash21(floor(q / vec2(0.26, 0.32)) + 8.0)) - 0.5) * 0.10 * see, 0.9 * (1.0 - lead * see), 0.0);
  }
  if (kind == ${SURFACE.GLAZE}) return Finish(c * (0.94 + 0.12 * softNoise(q * 1.6)), vec2(0.0), 0.72, 0.0);
  if (kind == ${SURFACE.LEAF}) {
    float tuft = softNoise(p.xz * 1.9 + p.y * 1.3) * 0.55 + softNoise(p.zy * 4.6 + p.x * 2.0) * 0.45;
    return Finish(c * (0.66 + 0.68 * tuft), (vec2(softNoise(p.xy * 3.3), softNoise(p.zy * 3.3 + 5.0)) - 0.5) * 0.55, 0.10, 0.0);
  }
  return Finish(c, vec2(0.0), 0.06, 0.0);
}

// Sunlight glancing off a finish, and the sky mirrored in it.
vec3 lustre(vec3 lit, Finish f, vec3 n, vec3 view, float sun) {
  vec3 mirrored = reflect(-view, n);
  vec3 seen = mix(vec3(0.30, 0.27, 0.22), skyBase(normalize(vec3(mirrored.x, max(mirrored.y, 0.02), mirrored.z))), smoothstep(-0.18, 0.12, mirrored.y));
  float facing = max(dot(n, view), 0.0);
  float rim = pow(1.0 - facing, 5.0);
  float glint = pow(max(dot(n, normalize(view + uSun)), 0.0), mix(18.0, 190.0, f.gloss)) * mix(0.25, 5.5, f.gloss * f.gloss) * sun;
  vec3 enamel = lit + seen * f.gloss * (0.07 + 0.75 * rim) + vec3(1.0, 0.90, 0.72) * glint * step(0.12, f.gloss);
  vec3 metal = f.colour * (seen * 1.55 + 0.16) + lit * 0.42 + f.colour * vec3(1.5, 1.35, 1.0) * glint * 1.6;
  return mix(enamel, metal, f.metal);
}
`;
