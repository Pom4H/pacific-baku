// Baku Psychoscript | Pacific, 14:30. Metres, Z up. Camera faces +Y.
const sc = C.scene,
  { sin, cos, PI, atan2, exp, pow, sqrt, min, max, abs } = Math,
  tau = 2 * PI;
// Edit these values, then rebuild. One unit is one metre. Angles are in radians.
const look = {
  seed: 64158,
  lensMM: 26,
  cameraHeight: 2.12,
  cameraMotion: 1,
  wind: 1,
  sunEnergy: 6.35,
  sunAngle: 0.016,
  sunDirection: [0.69, -0.69, -1],
  skyFill: 1.04,
  asphaltNormal: 0.89,
  leafGlow: 0.092,
  samples: 24,
  wakesurf: true,
  swell: 0.86,
  gulls: true,
  useVideo: false, // Optional local assets/breakers.mp4
};
let seed = look.seed;
const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const range = (a, b) => a + (b - a) * random();
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  scale = (p, s) => [p[0] * s, p[1] * s, p[2] * s];
const link = (name, d) => {
  let o = D.objects.new(name, d);
  sc.collection.objects.link(o);
  return o;
};
function node(t, type, x, y = 0) {
  const n = t.nodes.new("ShaderNode" + type);
  n.location = [x, y];
  return n;
}
function wire(t, a, b) {
  t.links.new(a, b);
}
function material(name, base, rough = 0.75) {
  let m = D.materials.new(name);
  m.use_nodes = true;
  let t = m.node_tree;
  let bs = t.nodes.get("Principled BSDF");
  bs.inputs["Base Color"].default_value = [...base, 1];
  bs.inputs["Roughness"].default_value = rough;
  m.diffuse_color = [...base, 1];
  return m;
}
function bitmap(name, non = false) {
  let im = D.images.get(name) ?? D.images.load(fs.stat("assets/" + name).path);
  if (non) im.colorspace_settings.name = "Non-Color";
  if (im.source !== "MOVIE") im.pack();
  return im;
}
function surface(label, file, tint, strength = 0.62) {
  let m = material(label, [0.32, 0.29, 0.26]),
    t = m.node_tree,
    b = t.nodes.get("Principled BSDF");
  let c = node(t, "TexImage", -1050, 320),
    nm = node(t, "TexImage", -1050, -50),
    n = node(t, "NormalMap", -690, -55);
  c.image = bitmap(file + "_Diffuse.jpg");
  nm.image = bitmap(file + "_nor_gl.jpg", true);
  let mult = node(t, "MixRGB", -680, 290);
  mult.blend_type = "MULTIPLY";
  mult.inputs[0].default_value = 1;
  mult.inputs[2].default_value = [...tint, 1];
  wire(t, c.outputs[0], mult.inputs[1]);
  wire(t, mult.outputs[0], b.inputs["Base Color"]);
  n.inputs[0].default_value = strength;
  wire(t, nm.outputs[0], n.inputs[1]);
  wire(t, n.outputs[0], b.inputs["Normal"]);
  if (file === "asphalt_02" || file === "palm_bark") {
    const r = node(t, "TexImage", -1050, -410);
    r.image = bitmap(file + "_Rough.jpg", true);
    const map = node(t, "MapRange", -675, -350);
    map.inputs[3].default_value = 0.21;
    map.inputs[4].default_value = 0.84;
    wire(t, r.outputs[0], map.inputs[0]);
    wire(t, map.outputs[0], b.inputs["Roughness"]);
  }

  return m;
}
const seaLevel = -1.92;
function makeSea() {
  const m = material("Surf | procedural", [0.02, 0.12, 0.2]),
    t = m.node_tree;
  t.nodes.clear();
  function op(type, x, y, a, b) {
    const n = node(t, "Math", x, y);
    n.operation = type;
    for (const [i, input] of [a, b].entries()) {
      if (typeof input === "number") n.inputs[i].default_value = input;
      else if (input) wire(t, input, n.inputs[i]);
    }
    return n.outputs[0];
  }
  function remap(x, y, v, lo, hi) {
    const n = node(t, "MapRange", x, y);
    n.clamp = true;
    wire(t, v, n.inputs[0]);
    n.inputs[1].default_value = lo;
    n.inputs[2].default_value = hi;
    return n.outputs[0];
  }
  function mix(x, y, fac, a, b) {
    const n = node(t, "MixRGB", x, y);
    wire(t, fac, n.inputs[0]);
    if (Array.isArray(a)) n.inputs[1].default_value = [...a, 1];
    else wire(t, a, n.inputs[1]);
    n.inputs[2].default_value = [...b, 1];
    return n.outputs[0];
  }
  // Face angle, crest height and distance to shore all come from the displaced surface.
  const geom = node(t, "NewGeometry", -2510, 630),
    pos = geom.outputs["Position"];
  const xyz = node(t, "SeparateXYZ", -2320, 1040),
    normal = node(t, "SeparateXYZ", -2300, 490);
  wire(t, pos, xyz.inputs[0]);
  wire(t, geom.outputs["Normal"], normal.inputs[0]);
  const X = xyz.outputs[0],
    Y = xyz.outputs[1],
    Z = xyz.outputs[2];
  const shore = op("SUBTRACT", -1970, 1160, Y, op("MULTIPLY", -2180, 1300, X, 0.41));
  const depth = remap(-1740, 1180, shore, 38, 78);
  const height = op("ADD", -1980, 880, Z, -seaLevel);
  const facing = op(
    "ADD",
    -1920,
    410,
    normal.outputs[1],
    op("MULTIPLY", -2110, 180, normal.outputs[0], -0.39),
  );
  const clock = node(t, "Value", -2540, -280);
  for (let f = 1; f <= 193; f += 4) {
    clock.outputs[0].default_value = (tau * (f - 1)) / 192;
    clock.outputs[0].keyframe_insert("default_value", { frame: f });
  }
  const drift = node(t, "CombineXYZ", -1990, -480);
  wire(t, op("SINE", -2260, -280, clock.outputs[0]), drift.inputs[1]);
  wire(t, op("COSINE", -2260, -530, clock.outputs[0]), drift.inputs[2]);
  const offset = node(t, "VectorMath", -1760, -430);
  offset.operation = "ADD";
  wire(t, pos, offset.inputs[0]);
  wire(t, drift.outputs[0], offset.inputs[1]);
  function noise(x, y, size) {
    const n = node(t, "TexNoise", x, y);
    wire(t, offset.outputs[0], n.inputs[0]);
    n.inputs["Scale"].default_value = size;
    n.inputs["Detail"].default_value = 4.5;
    n.inputs["Roughness"].default_value = 0.605;
    return n.outputs[0];
  }
  const swell = noise(-1510, -200, 0.77),
    ripple = noise(-1510, -620, 5.35);
  const rough = op("MULTIPLY", -1190, -320, op("SUBTRACT", -1280, -615, ripple, 0.5), 0.43);
  const slope = op("ADD", -970, 90, facing, rough);
  const light = remap(-740, 240, slope, -0.23, 0.235);
  const shallows = mix(-1140, 840, depth, [0.017, 0.222, 0.199], [0.012, 0.079, 0.135]);
  const glass = mix(-680, 860, remap(-915, 1100, height, -0.26, 0.66), shallows, [0.008, 0.186, 0.202]);
  const face = mix(-420, 700, light, glass, [0.069, 0.186, 0.289]);
  const shadow = mix(-180, 690, remap(-485, 180, slope, 0.01, -0.295), face, [0.004, 0.038, 0.061]);
  // The foam threshold falls near the shallows. Small ripples cut holes in each breaking lip.
  const turbulence = op("ADD", -875, -450, op("MULTIPLY", -1130, -190, swell, 0.86), rough);
  const churn = op("ADD", -675, -380, turbulence, height);
  const foamDepth = op("MULTIPLY", -661, 1460, remap(-918, 1480, shore, 73, 41), 0.735);
  const crest = op("ADD", -391, -342, churn, foamDepth);
  const white = remap(-140, -321, crest, 1.155, 1.412);
  const beach = remap(-210, 1280, shore, 48.2, 38.2);
  const wash = op("MULTIPLY", 76, 1100, beach, remap(-107, 1520, turbulence, 0.33, 0.655));
  const water = mix(320, 676, op("MAXIMUM", 122, 210, white, wash), shadow, [1.34, 1.59, 1.72]);
  const flash = remap(
    250,
    -410,
    op("ADD", 100, -680, slope, op("MULTIPLY", -510, -885, ripple, 0.91)),
    0.613,
    0.889,
  );
  const strip = remap(-435, 1890, op("DIVIDE", -654, 1830, X, Y), 0.16, -0.48);
  const silver = mix(759, 425, op("MULTIPLY", 512, -182, flash, strip), water, [4.1, 3.8, 3.12]);
  const horizon = mix(1000, 430, remap(630, 1180, Y, 112, 360), silver, [0.077, 0.158, 0.268]);
  const emission = node(t, "Emission", 1290, 430),
    out = node(t, "OutputMaterial", 1500, 430);
  wire(t, horizon, emission.inputs[0]);
  wire(t, emission.outputs[0], out.inputs[0]);

  return m;
}

function radiance(label, video = false) {
  let m = material(label, [0.25, 0.5, 0.75]),
    t = m.node_tree;
  t.nodes.clear();
  let out = node(t, "OutputMaterial", 260),
    em = node(t, "Emission", 10),
    src = node(t, video ? "TexImage" : "VertexColor", -420);
  if (video) {
    src.image = bitmap("breakers.mp4");
    src.image_user.frame_duration = 193;
    src.image_user.use_auto_refresh = true;
    src.image_user.frame_start = 1;
  } else src.layer_name = "Color";
  wire(t, src.outputs[0], em.inputs[0]);
  wire(t, em.outputs[0], out.inputs[0]);
  return m;
}
// Paving, sand, ocean, sky and camera.

const street = surface("Sun-bleached bitumen", "asphalt_02", [0.91, 0.81, 0.72], look.asphaltNormal);
const bark = surface("Coconut palm | leaf scars", "palm_bark", [1.65, 1.48, 1.22]);
const sand = surface("Dry sand", "coast_sand_02", [1.68, 1.49, 1.35], 0.55);
const mulch = surface("River stones", "gravel_ground_01", [0.5, 0.4, 0.32]);
const paint = material("Faded chalk", [0.61, 0.575, 0.49]),
  curb = material("Cast stone", [0.465, 0.413, 0.355]);
const wood = material("Salt weathered timber", [0.245, 0.19, 0.134]),
  rope = material("Manila rope", [0.18, 0.128, 0.071]);
const sea = look.useVideo ? radiance("Surf | moving plate", true) : makeSea();
class Geo {
  constructor() {
    this.p = [];
    this.f = [];
    this.u = [];
    this.c = [];
  }
  v(p, c) {
    let i = this.p.length / 3;
    this.p.push(...p);
    if (c) this.c.push(...c, 1);
    return i;
  }
  q(a, b, c, d, x = 0, y = 0, w = 1, h = 1) {
    this.f.push(a, b, c, d);
    this.u.push(x, y, x + w, y, x + w, y + h, x, y + h);
  }
  async build(name, m, smooth = false) {
    let o = link(name, D.meshes.new(name)),
      opt = {
        object: name,
        positions: new Float32Array(this.p),
        face_sizes: new Int32Array(this.f.length / 4).fill(4),
        face_vertices: new Int32Array(this.f),
        smooth,
      };
    if (this.c.length) {
      opt.colors = new Float32Array(this.c);
      opt.color_domain = "POINT";
    } else opt.uvs = new Float32Array(this.u);
    await bulk.mesh_upload(opt);
    o.data.materials.append(m);
    return o;
  }
}
const a = 0.39,
  ca = cos(a),
  sa = sin(a);
const point = (x, y, z) => [x * ca - y * sa, 15.65 + x * sa + y * ca, z];
function box(g, x, y, z, w, l, h, tex = 2) {
  let i = g.p.length / 3;
  for (let dz of [0, h])
    for (let [u, v] of [
      [0, 0],
      [w, 0],
      [w, l],
      [0, l],
    ])
      g.v(point(x + u, y + v, z + dz));
  g.q(i + 4, i + 5, i + 6, i + 7, x / tex, y / tex, w / tex, l / tex);
  g.q(i + 3, i + 2, i + 1, i);
  for (let j = 0; j < 4; j++) {
    let e = i + j,
      f = i + ((j + 1) % 4);
    g.q(e, f, f + 4, e + 4, 0, 0, (j % 2 ? l : w) / tex, h / tex);
  }
}
function bevel(o, b) {
  let m = o.modifiers.new("Worn edges", "BEVEL");
  m.width = b;
  m.segments = 3;
  m.limit_method = "ANGLE";
}
function tube(g, path, radii, n = 10, aspect = 1) {
  let start = g.p.length / 3,
    prev = 0;
  for (let i = 0; i < path.length; i++) {
    const p = path[i],
      r = radii[i],
      d = plus(path[min(i + 1, path.length - 1)], scale(path[max(i - 1, 0)], -1));
    let az = atan2(d[1], d[0]),
      el = atan2(sqrt(d[0] ** 2 + d[1] ** 2), d[2]);
    if (abs(el) < 0.43) az = 0;
    let v = prev + (i ? Math.hypot(...plus(p, scale(path[i - 1], -1))) / aspect : 0);
    for (let j = 0; j < n; j++) {
      let t = (tau * j) / n,
        x = r * cos(t),
        y = r * sin(t);
      let k = g.v(
        plus(p, [
          x * cos(el) * cos(az) - y * sin(az),
          x * cos(el) * sin(az) + y * cos(az),
          -x * sin(el),
        ]),
      );
      if (i) {
        let f = ((j + 1) % n) + start + i * n;
        g.q(k - n, f - n, f, k, j / n, prev, 1 / n, v - prev);
      }
    }
    prev = v;
  }
}
// A second, larger patch of worn bitumen breaks up the tile repeat. Use
// object space for wear so dust and chips continue across paint boundaries.
function patina(m, road) {
  const t = m.node_tree,
    b = t.nodes["Principled BSDF"],
    space = node(t, "TexCoord", -2050, 830).outputs["Object"];
  function mask(x, y, f, lo, hi) {
    let noise = node(t, "TexNoise", x, y),
      band = node(t, "MapRange", x + 215, y);
    noise.inputs["Scale"].default_value = f;
    noise.inputs["Detail"].default_value = 6;
    noise.inputs["Roughness"].default_value = 0.68;
    wire(t, space, noise.inputs[0]);
    wire(t, noise.outputs[0], band.inputs[0]);
    band.inputs[1].default_value = lo;
    band.inputs[2].default_value = hi;
    return band.outputs[0];
  }
  function layer(x, y, op, fac, a, b) {
    const n = node(t, "MixRGB", x, y);
    n.blend_type = op;
    if (typeof fac === "number") n.inputs[0].default_value = fac;
    else wire(t, fac, n.inputs[0]);
    for (const [i, c] of [a, b].entries())
      if (Array.isArray(c)) n.inputs[i + 1].default_value = [...c, 1];
      else wire(t, c, n.inputs[i + 1]);
    return n.outputs[0];
  }
  function scan(id, scale, dx, y) {
    const map = node(t, "Mapping", -1740, y),
      im = node(t, "TexImage", -1430, y);
    map.inputs[1].default_value = [dx, 0.29, 0];
    map.inputs[2].default_value = [0, 0, 0.61];
    map.inputs[3].default_value = [scale, scale, scale];
    im.image = bitmap(id + "_Diffuse.jpg");
    wire(t, space, map.inputs[0]);
    wire(t, map.outputs[0], im.inputs[0]);
    return im.outputs[0];
  }
  const old = scan("asphalt_04", 0.19, 0.53, 1720),
    wear = mask(-1800, 1270, 0.72, 0.345, 0.67),
    fine = mask(-1800, 815, 55, 0.376, 0.627);
  const patches = layer(-1140, 1080, "MIX", wear, [0.26, 0.235, 0.22], [1.26, 1.193, 1.035]);
  const grains = layer(-1140, 795, "MIX", fine, [0.615, 0.594, 0.55], [1.3, 1.27, 1.18]);
  let color;
  if (road) {
    const name = b.inputs[0].links[0].from_node.name;
    t.links.remove(b.inputs[0].links[0]);
    const base = t.nodes[name].outputs[0];
    const weather = layer(-875, 1470, "MIX", 0.125, base, old);
    color = layer(-645, 1230, "MULTIPLY", 0.76, weather, patches);
    color = layer(-395, 780, "MULTIPLY", 0.6, color, grains);
  } else {
    const chips = mask(-1340, 405, 18, 0.413, 0.556);
    const tint = layer(-820, 970, "MIX", chips, old, [0.77, 0.711, 0.58]);
    color = layer(-590, 815, "MULTIPLY", 0.7, tint, grains);
    color = layer(-370, 720, "MULTIPLY", 0.45, color, patches);
  }
  wire(t, color, b.inputs[0]);
}
patina(street, true);
patina(paint, false);
const debris = new Geo(),
  strand = new Geo(),
  iron = new Geo();
function colourMat(name) {
  const m = material(name, [0.2, 0.18, 0.12], 0.86),
    t = m.node_tree,
    c = node(t, "VertexColor", -500, 200);
  c.layer_name = "Color";
  wire(t, c.outputs[0], t.nodes["Principled BSDF"].inputs[0]);
  return m;
}
const aggregate = colourMat("Shells, cinders & grit"),
  dry = colourMat("Fallen palm fibre");
function pebble(g, p, r, h, color) {
  const n = 6,
    origin = g.p.length / 3,
    tw = range(0, 6),
    ratio = range(0.54, 1.03);
  for (let j = 0; j < 3; j++)
    for (let k = 0; k < n; k++) {
      let a = (tau * k) / n + tw,
        rad = r * [0.87, 1, 0.43][j] * range(0.71, 1.28);
      let i = g.v(
        plus(p, [cos(a) * rad, sin(a) * rad * ratio, h * [-0.21, 0.43, 0.93][j] * range(0.8, 1.12)]),
        scale(color, [0.22, 0.72, 1.06][j]),
      );
      if (j) {
        let b = origin + j * n + ((k + 1) % n);
        g.q(i - n, b - n, b, i);
      }
    }
  g.q(origin + 12, origin + 13, origin + 14, origin + 15);
  g.q(origin + 15, origin + 16, origin + 17, origin + 12);
}
function twig(x, y, z, len, w, c) {
  let a = range(0, tau),
    k,
    curve = range(-0.16, 0.16);
  for (let j = 0; j <= 5; j++) {
    let u = j / 5,
      t = a + u * curve,
      r = w * (0.16 + sin(PI * u) ** 0.65);
    let p = point(
      x + cos(t) * u * len,
      y + sin(t) * u * len,
      z + sin(u * PI) * range(0.001, 0.009) + 0.001,
    );
    const v = strand.v(plus(p, [r * sin(t), -r * cos(t), 0]), c);
    strand.v(plus(p, [-r * sin(t), r * cos(t), r * 0.57]), scale(c, 0.51));
    if (j) strand.q(k, k + 1, v + 1, v);
    k = v;
  }
}
const stone = [0.185, 0.146, 0.114],
  flake = [0.314, 0.181, 0.074];
for (let bed of [-4.8, 4.18, 7.79]) {
  for (let i = 0; i < 465; i++) {
    let x = bed + range(0.08, 2.5),
      y = range(-3.23, -0.24),
      s = range(0.007, 0.06);
    pebble(debris, point(x, y, 0.111), s, s * range(0.44, 1.33), scale(stone, range(0.12, 1.42)));
    if (i % 3 === 0)
      twig(x, y, 0.118, range(0.084, 0.373), range(0.002, 0.016), scale(flake, range(0.28, 1.12)));
  }
  for (let i = 0; i < 270; i++) {
    let x = bed + range(-0.31, 2.83),
      y = -3.41 - random() ** 3 * 0.62,
      s = range(0.003, 0.019);
    pebble(debris, point(x, y, 0.0006), s, s * 0.55, scale(stone, range(0.18, 1.12)));
    if (i % 11 === 0)
      twig(x, y, 0.002, range(0.017, 0.116), range(0.002, 0.008), scale(flake, range(0.32, 0.91)));
  }
}
for (let i = 0; i < 1500; i++) {
  let x = range(-10, 6),
    y = -0.19 - random() ** 3 * 1.25,
    s = range(0.002, 0.021);
  pebble(debris, point(x, y, 0.001), s, s * 0.61, scale(stone, range(0.15, 1.4)));
}
for (let i = 0; i < 380; i++) {
  let x = range(-10, 3),
    y = range(-13, -3.6),
    s = range(0.002, 0.013);
  pebble(debris, point(x, y, 0.001), s, 0.4 * s, scale(stone, range(0.25, 1.6)));
  if (i % 7 === 0)
    twig(x, y, 0.001, range(0.02, 0.104), range(0.002, 0.009), scale(flake, range(0.32, 1.12)));
}
await debris.build("Windblown grit", aggregate, true);
await strand.build("Dry leaves", dry);

const road = new Geo(),
  mark = new Geo(),
  kerb = new Geo(),
  beds = new Geo(),
  posts = new Geo(),
  cable = new Geo(),
  beach = new Geo();
box(road, -36, -29, -0.19, 72, 29, 0.19, 3.26);
for (let i = -9; i < 13; i++) {
  let x = i * 2.7 + 0.05;
  box(kerb, x, -0.18, -0.045, 2.687, 0.18, 0.19);
  for (let j = 0; j < 75; j++) {
    let l = 0.0685,
      y = -5.15 + j * l;
    if (random() < 0.034) continue;
    box(mark, x + range(-0.008, 0.008), y, 0.001, 0.083 + range(-0.005, 0.005), l + 0.0001, 0.001);
    if (i > -4 && i < 5) box(mark, x + 0.22, y - 8.66, 0.001, 0.084, l + 0.0001, 0.001);
  }
}
for (let x of [-4.8, 4.18, 7.79]) {
  box(beds, x, -3.3, 0, 2.55, 3.22, 0.109, 2.1);
  box(kerb, x - 0.1, -3.4, 0, 0.15, 3.33, 0.16);
  box(kerb, x + 2.52, -3.4, 0, 0.15, 3.33, 0.16);
  box(kerb, x + 0.05, -3.4, 0, 2.47, 0.16, 0.16);
}
for (let i = -10; i < 15; i++) {
  const x = 1.96 * i + 0.53,
    h = 0.83 + 0.024 * sin(i * 17),
    sag = 0.15 + 0.037 * cos(i * 71);
  const post = Array.from({ length: 6 }, (_, j) =>
    point(
      x + 0.071 + (0.012 * sin(i * 33) * j) / 5,
      1.12,
      [-0.14, 0.02, 0.56, h - 0.04, h - 0.011, h][j],
    ),
  );
  tube(posts, post, [0.083, 0.084, 0.08, 0.08, 0.074, 0.002], 12, 0.93);
  tube(
    iron,
    [
      point(x + 0.07, 1.039, h - 0.109),
      point(x + 0.07, 1.022, h - 0.109),
      point(x + 0.07, 1.018, h - 0.109),
    ],
    [0.017, 0.017, 0.002],
    9,
  );
  let path = [],
    rs = [];
  for (let j = 0; j <= 22; j++) {
    const t = j / 22;
    path.push(
      point(
        x + 0.07 + t * 1.96,
        1.12 + 0.016 * sin(t * PI) * sin(i),
        0.72 + 0.024 * ((1 - t) * sin(i * 17) + t * sin((i + 1) * 17)) - sag * sin(PI * t),
      ),
    );
    rs.push(0.012 + 0.001 * sin(t * 25));
  }
  tube(cable, path, rs, 8);
}
await iron.build("Oxidized bolts", material("Forged metal", [0.086, 0.066, 0.044], 0.42), true);

for (let i = 0; i <= 120; i++)
  for (let j = 0; j <= 84; j++) {
    let x = i * 0.65 - 37,
      y = j * 0.42,
      z =
        0.035 -
        0.049 * y +
        0.026 * sin(1.7 * x + sin(y * 2)) +
        0.033 * cos(x * 2 - y * 2.6) +
        range(-0.008, 0.008);
    let k = beach.v(point(x, y, z));
    if (i && j) beach.q(k - 86, k - 1, k, k - 85, x / 13, y / 13, 0.65 / 13, 0.42 / 13);
  }
await road.build("01 • Seafront drive", street);
await mark.build("02 • Parking bays", paint);
bevel(await kerb.build("03 • Curb stones", curb), 0.024);
await beds.build("04 • Planters", mulch);
await posts.build("05 • Fence posts", wood, true);
await cable.build("06 • Rope", rope, true);
await beach.build("07 • Dunes", sand, true);
const ocean = new Geo();
if (look.useVideo) {
  for (let j = 0; j < 4; j++) {
    let l = -120 + j * 60,
      r = l + 60,
      i = ocean.v([l, 136, -11]);
    ocean.v([r, 136, -11]);
    ocean.v([r, 136, 9]);
    ocean.v([l, 136, 9]);
    ocean.q(i, i + 1, i + 2, i + 3, j % 2 ? 0.68 : 0.18, 1 - 882 / 1280, j % 2 ? -0.5 : 0.5, 96 / 1280);
  }
} else {
  // Flat base for Blender Ocean. Allocate more tessellation to the surf line.
  const nx = 238,
    ny = 326;
  for (let j = 0; j <= ny; j++) {
    const u = j / ny,
      y = 19 + 64 * u + 95 * u * u + 482 * u ** 18;
    for (let i = 0; i <= nx; i++) {
      const k = ocean.v([(i / nx - 0.5) * (1.02 * y + 18), y, seaLevel]);
      if (i && j) ocean.q(k - nx - 2, k - nx - 1, k, k - 1, (i - 1) / nx, (j - 1) / ny, 1 / nx, 1 / ny);
    }
  }
}
const surfaceObject = await ocean.build("08 • Breakers", sea, true);
if (!look.useVideo) {
  function seaState(index) {
    const m = surfaceObject.modifiers.new(index ? "Return swell" : "Incoming swell", "OCEAN");
    m.geometry_mode = "DISPLACE";
    m.resolution = 17;
    m.viewport_resolution = 17;
    m.spatial_size = 89;
    m.wind_velocity = 8.6;
    m.wave_alignment = 0.72;
    m.wave_direction = -2.055;
    m.choppiness = 0.62;
    m.wave_scale_min = 0.085;
    m.damping = 0.93;
    m.random_seed = 7;
    // Wrap the time of each spectrum only at zero weight in the looping variant.
    for (let f = 1; f <= 193; f += 2) {
      const t = (f - 1) / 192;
      m.time = 6 + 8 * (index ? (t < 0.5 ? t : t - 1) : t);
      m.wave_scale = look.swell * (look.wakesurf ? 1 : index ? cos(t * PI) ** 2 : sin(t * PI) ** 2);
      for (const field of ["time", "wave_scale"]) m.keyframe_insert(field, { frame: f });
    }
  }
  seaState(0);
  if (!look.wakesurf) seaState(1);
  // Sample native Ocean into absolute shape keys for Baku's isolated EEVEE render worker.
  {
    const o = surfaceObject,
      data = o.data,
      keys = [],
      buf = new Float32Array(data.vertices.length * 3);
    for (let f = 1; f <= 193; f += 3) {
      sc.frame_set(f);
      const surf = o.evaluated_get(C.evaluated_depsgraph_get());
      surf.data.vertices.foreach_get("co", buf);
      keys.push(new Float32Array(buf));
    }
    for (const mod of Array.from(o.modifiers)) o.modifiers.remove(mod);
    sc.frame_set(1);
    const first = o.shape_key_add({ name: "Swell 001" }),
      action = data.shape_keys;
    action.use_relative = false;
    for (let i = 0; i < keys.length; i++) {
      const k = i === 0 ? first : o.shape_key_add({ name: "Swell " + (1 + i * 3), from_mix: false });
      k.interpolation = "KEY_CATMULL_ROM";
      k.data.foreach_set("co", keys[i]);
      action.eval_time = k.frame;
      action.keyframe_insert("eval_time", { frame: 1 + i * 3 });
    }
    sc.frame_set(1);
  }
}

// Layered cliffs behind the waterline fade into the marine haze.
const far = new Geo();
for (let j = 0; j < 3; j++) {
  const y = 144 - 3 * j;
  for (let i = 0; i <= 540; i++) {
    let t = i / 540,
      x = (0.154 + 0.084 * j + 0.56 * t) * y;
    const profile =
      0.024 +
      0.046 * sin(t * 4.64 + j) +
      0.024 * sin(t * 13 + j * 0.81) +
      0.004 * cos(t * 51) +
      0.0023 * cos(t * 127 + j) +
      range(-0.0009, 0.0009);
    const h =
      (0.006 + 0.036 * t + profile * 0.087 + 0.0006 * sin(t * 537) + 0.001 * cos(t * 117)) *
      min(1, t * 6.2) *
      (1 - 0.19 * j);
    const c = [
      [0.216, 0.304, 0.443],
      [0.162, 0.24, 0.361],
      [0.109, 0.185, 0.326],
    ][j];
    const v = far.v([x, y, -3.4], scale(plus(c, [0.11, 0.079, 0.053]), 0.87));
    far.v([x, y, 2.1 + h * y], scale(c, 1 + 0.014 * cos(i / 5) + 0.014 * sin(i * 1.98)));
    if (i) far.q(v - 2, v, v + 1, v - 1);
  }
}
const cape = await far.build("Hazy headlands", radiance("Aerial perspective"));
cape.visible_shadow = false;
cape.scale = [4.91, 4.91, 4.91];
cape.location.z = -8.55;
const rocks = new Geo();
for (let i = 0; i < 164; i++) {
  let x = range(13.5, 29),
    y = range(46, 51),
    r = range(0.115, 0.69);
  pebble(
    rocks,
    [x, y, -2.31],
    r,
    r * range(0.45, 1.26),
    scale([0.148, 0.13, 0.106], range(0.41, 1.61)),
  );
}
await rocks.build("Breakwater", aggregate, true);

if (look.wakesurf) // Wake boat and rider. The local X axis points astern. The waterline is at Z=0.
{
  const root = link("Crossing | travel", null),
    hull = link("Launch | heave", null),
    board = link("Rider | carve", null);
  hull.parent = root;
  board.parent = root;
  const gelcoat = colourMat("Marine enamel"),
    kit = colourMat("Neoprene & flotation foam");
  const shell = gelcoat.node_tree.nodes["Principled BSDF"];
  shell.inputs["Roughness"].default_value = 0.24;
  shell.inputs["Coat Weight"].default_value = 0.34;
  const ink = [0.009, 0.018, 0.032],
    blue = [0.008, 0.056, 0.104],
    white = [0.92, 0.94, 0.87],
    teal = [0.018, 0.39, 0.45],
    amber = [0.53, 0.091, 0.016],
    glass = [0.061, 0.132, 0.163],
    steel = [0.38, 0.44, 0.47],
    skin = [0.42, 0.192, 0.093];
  async function mount(g, label, parent, mat = gelcoat, smooth = false) {
    let o = await g.build(label, mat, smooth);
    o.parent = parent;
    return o;
  }
  function panel(g, p, q, r, s, c) {
    g.q(g.v(p, c), g.v(q, c), g.v(r, c), g.v(s, c));
  }
  function strut(g, p, q, r, c, end = r) {
    let axis = plus(q, scale(p, -1)),
      az = atan2(axis[1], axis[0]),
      el = atan2(Math.hypot(axis[1], axis[0]), axis[2]);
    for (let i = 0; i < 10; i++) {
      const pt = (pos, rad, a) =>
        plus(
          pos,
          scale(
            [
              cos(a) * cos(el) * cos(az) - sin(a) * sin(az),
              cos(a) * cos(el) * sin(az) + sin(a) * cos(az),
              -cos(a) * sin(el),
            ],
            rad,
          ),
        );
      let a = (tau * i) / 10,
        b = (tau * (i + 1)) / 10;
      panel(g, pt(p, r, a), pt(p, r, b), pt(q, end, b), pt(q, end, a), c);
    }
  }
  function oval(g, p, size, c) {
    for (let j = 0; j <= 8; j++)
      for (let i = 0; i <= 14; i++) {
        let a = (tau * i) / 14,
          b = PI * (j / 8 - 0.5),
          k = g.v(plus(p, [cos(a) * cos(b) * size[0], sin(a) * cos(b) * size[1], sin(b) * size[2]]), c);
        if (i && j) g.q(k - 16, k - 15, k, k - 1);
      }
  }
  const boat = new Geo(),
    rail = new Geo(),
    crew = new Geo();
  const levels = [
    [0.144, 0.77],
    [0.17, 0.82],
    [0.313, 0.95],
    [0.36, 0.97],
    [0.725, 0.995],
    [0.765, 1],
    [0.895, 0.99],
    [0.895, 0.85],
    [0.51, 0.77],
  ];
  const rows = [blue, white, teal, blue, ink, white, white, steel];
  function section(i, k, sign) {
    let f = i / 36,
      [z, w] = levels[k],
      beam = 1.23 * (1 - (1 - f) ** 5.5) * (0.96 + 0.1 * sin(f * PI));
    return [
      -3.61 + 7.13 * f + (1 - f) ** 4 * (0.85 - z) * 0.98,
      w * sign * beam,
      z + 0.31 * (1 - f) ** 4 + 0.037 * sin(f * PI),
    ];
  }
  for (let k = 0; k < 8; k++) {
    for (let side of [-1, 1])
      for (let i = 0; i < 36; i++) {
        let corners = [
          section(i, k, side),
          section(i + 1, k, side),
          section(i + 1, k + 1, side),
          section(i, k + 1, side),
        ];
        if (side > 0) corners.reverse();
        panel(boat, ...corners, rows[k]);
      }
    panel(
      boat,
      section(36, k, -1),
      section(36, k, 1),
      section(36, k + 1, 1),
      section(36, k + 1, -1),
      rows[k],
    );
  }
  for (let s of [-1, 1]) {
    let a = [-1.36, s * 0.94, 0.84],
      b = [-0.56, s * 0.88, 1.53],
      c = [0.65, s * 0.97, 0.84];
    panel(boat, a, b, plus(b, [0.14, 0, -0.02]), c, glass);
    strut(rail, a, b, 0.032, steel);
    strut(rail, b, c, 0.032, ink);
    strut(rail, [0.71, s * 1.07, 0.8], [1.56, s * 0.91, 2.22], 0.065, ink);
    strut(rail, [2.12, s * 1.04, 0.8], [1.56, s * 0.91, 2.22], 0.046, steel);
    strut(rail, [-0.42, s * 0.92, 2.09], [1.71, s * 0.92, 2.1], 0.049, ink);
    strut(rail, [0.07, s * 0.92, 2.12], [1.24, s * 0.93, 1.72], 0.02, ink);
    strut(rail, [0.65, s * 0.91, 0.92], [1.15, s * 0.9, 1.14], 0.071, white);
    oval(rail, [2.9, s * 0.6, 0.78], [0.51, 0.34, 0.23], white);
    oval(rail, [1.58, s * 0.57, 1.99], [0.112, 0.112, 0.129], ink);
  }
  panel(
    boat,
    [-1.36, -0.94, 0.84],
    [-1.36, 0.94, 0.84],
    [-0.56, 0.88, 1.53],
    [-0.56, -0.88, 1.53],
    glass,
  );
  strut(rail, [-0.56, -0.88, 1.53], [-0.56, 0.88, 1.53], 0.028, steel);
  panel(boat, [-0.42, -0.95, 2.11], [1.74, -0.95, 2.11], [1.74, 0.95, 2.11], [-0.42, 0.95, 2.11], ink);
  strut(rail, [1.59, -0.98, 2.2], [1.59, 0.98, 2.2], 0.067, ink);
  panel(boat, [3.2, -1, 0.27], [4, -1, 0.25], [4, 1, 0.25], [3.2, 1, 0.27], white);
  // Seated driver behind the windscreen.
  oval(crew, [0.16, -0.44, 1.13], [0.205, 0.23, 0.38], white);
  oval(crew, [0.04, -0.44, 1.62], [0.135, 0.121, 0.163], skin);
  oval(crew, [0.045, -0.44, 1.72], [0.17, 0.136, 0.083], ink);
  for (let side of [-1, 1])
    strut(
      crew,
      [0.125, -0.44 + side * 0.22, 1.34],
      [-0.43, -0.44 + side * 0.16, 1.16],
      0.065,
      skin,
      0.04,
    );
  await mount(boat, "Bow | two-tone hull", hull);
  await mount(rail, "Wake tower & canopy", hull, gelcoat, true);
  await mount(crew, "Helm", hull, kit, true);
  const deck = new Geo(),
    rider = new Geo();
  for (let j = 0; j <= 24; j++) {
    const u = j / 24,
      x = (u - 0.5) * 1.79,
      w = 0.28 * pow(max(0, sin(u * PI)), 0.49),
      z = 0.096 * (1 - u) ** 5 + 0.026 * u ** 4;
    for (let [y, h] of [
      [-w, z - 0.041],
      [-w, z],
      [w, z],
      [w, z - 0.041],
    ])
      deck.v([x, y, h], j < 6 ? amber : white);
    if (j) {
      let k = j * 4;
      for (let i = 0; i < 4; i++) {
        let b = (i + 1) % 4;
        deck.q(k + i - 4, k + b - 4, k + b, k + i);
      }
    }
  }
  // Bent knees and a low centre of mass over the rail, with arms counterbalancing the turn.
  const hip = [0.105, 0, 0.733],
    chest = [-0.033, -0.071, 1.162],
    head = [-0.139, -0.086, 1.447];
  for (let s of [-1, 1]) {
    const foot = [0.369 * s, 0.027 * s, 0.077],
      knee = [s * 0.336 - 0.139, 0.124 * s - 0.067, 0.406],
      thigh = plus(hip, [0.116 * s, 0.038 * s, 0]);
    oval(rider, foot, [0.142, 0.064, 0.057], ink);
    strut(rider, foot, knee, 0.049, ink, 0.079);
    oval(rider, knee, [0.079, 0.079, 0.077], ink);
    strut(rider, knee, thigh, 0.084, ink, 0.125);
    oval(rider, thigh, [0.12, 0.119, 0.13], ink);
    const shoulder = plus(chest, [0.178 * s, 0.079 * s, 0]),
      elbow = [0.468 * s - 0.038, 0.12 * s - 0.099, 1.04 + 0.067 * s],
      hand = [0.738 * s - 0.06, 0.161 * s - 0.077, 1.04 + 0.14 * s];
    strut(rider, shoulder, elbow, 0.07, ink, 0.047);
    strut(rider, elbow, hand, 0.053, ink, 0.031);
    oval(rider, hand, [0.069, 0.048, 0.045], skin);
    oval(rider, shoulder, [0.078, 0.075, 0.078], ink);
  }
  strut(rider, hip, chest, 0.146, ink, 0.17);
  oval(rider, plus(chest, [0.04, 0, -0.102]), [0.213, 0.153, 0.242], amber);
  strut(rider, chest, head, 0.083, skin, 0.071);
  oval(rider, head, [0.115, 0.106, 0.145], skin);
  oval(rider, plus(head, [0.026, 0.006, 0.064]), [0.125, 0.109, 0.106], ink);
  await mount(deck, "Surfboard | rail", board);
  await mount(rider, "Wakesurfer | orange vest", board, kit, true);
  // Probe the same evaluated triangles seen by the renderer. The hull spans
  // several samples, while the rider responds to the shorter local wave.
  const measurements = [];
  for (let frame = 1; frame <= 193; frame += 2) {
    const t = (frame - 1) / 192,
      a = t * tau,
      x = 17.25 - 38.5 * t,
      y = 112 + 0.85 * sin(a),
      bx = 8.39 + 0.72 * sin(2 * a),
      by = -2.95 + 0.53 * sin(3 * a);
    sc.frame_set(frame);
    const evaluated = surfaceObject.evaluated_get(C.evaluated_depsgraph_get());
    function waterAt(dx, dy) {
      if (look.useVideo) return seaLevel + 0.045 * sin(3 * a + dx * 0.6 + dy * 0.39);
      const [hit, p] = evaluated.ray_cast([x + dx, y + dy, 4], [0, 0, -1]);
      if (!hit) throw Error("Missing ocean under hull at " + frame);
      return p.z;
    }
    const bow = waterAt(-2.87, 0),
      stern = waterAt(2.84, 0),
      port = waterAt(0, -1.03),
      starboard = waterAt(0, 1.03),
      mid = waterAt(0, 0);
    measurements.push({
      frame,
      a,
      x,
      y,
      bx,
      by,
      height: (bow + stern + port + starboard + 2 * mid) / 6,
      pitch: atan2(bow - stern, 5.71),
      roll: atan2(starboard - port, 2.06),
      rider: waterAt(bx, by),
      rail: atan2(waterAt(bx - 0.72, by) - waterAt(bx + 0.72, by), 1.44),
    });
  }
  for (let i = 0; i < measurements.length; i++) {
    const m = measurements[i],
      { frame, a, x, y, bx, by } = m;
    // The hull averages short changes in water height from two adjacent samples.
    const soft = (k) =>
      0.49 * m[k] +
      0.3 * measurements[max(i - 1, 0)][k] +
      0.21 * measurements[min(i + 1, measurements.length - 1)][k];
    const z = soft("height");
    root.location = [x, y, z];
    root.keyframe_insert("location", { frame });
    hull.location = [0, 0, -0.078 + 0.018 * sin(9 * a)];
    hull.rotation_euler = [0.72 * soft("roll"), 0.035 + 0.89 * soft("pitch"), 0.034 * cos(a)];
    board.location = [bx, by, 0.189 + soft("rider") - z + 0.049 * sin(6 * a)];
    board.rotation_euler = [0.174 * sin(3 * a), 0.07 + 0.56 * soft("rail"), 0.24 * cos(3 * a)];
    for (const o of [hull, board])
      for (const field of ["location", "rotation_euler"]) o.keyframe_insert(field, { frame });
  }
  sc.frame_set(1);

  // Three bands of turbulence widen behind the transom. Break up both
  // boundaries and animate the wave height independently of the boat.
  const wash = new Geo(),
    spray = new Geo(),
    turbulence = radiance("Sea spray and aerated water");
  const whitewater = [1.29, 1.56, 1.77],
    lagoon = [0.032, 0.176, 0.21],
    slick = [0.008, 0.052, 0.082];
  for (let side of [-1, 0, 1]) {
    for (let i = 0; i <= 220; i++) {
      let t = i / 220,
        x = side === 0 ? 2.8 + 30 * t : -2.31 + 36 * t,
        centre = side * (0.94 + 8.88 * t + 0.21 * sin(t * 28) + 0.11 * sin(t * 53)),
        width = (side === 0 ? 0.94 : 0.21) + 1.54 * t,
        height = (side === 0 ? 0.149 : 0.358) * sin((min(1, t * 3.7) * PI) / 2) * (1 - t) ** 1.37;
      for (let j = 0; j <= 16; j++) {
        let f = j / 16,
          v = 2 * f - 1,
          d = v * width,
          crest = exp(-((v - 0.09) ** 2) * 7),
          h =
            height * (crest + range(-0.24, 0.39)) + 0.034 * sin(4 * tau * t + v * 6) + 0.072 * (1 - t),
          foam =
            (1 - t) ** 2 *
            range(0.08, 1.37) *
            (side === 0 ? 0.96 : 1) *
            (0.046 + crest * 0.96) *
            min(1, 1.5 * t + 0.61);
        let c = plus(scale(v < -0.28 ? slick : lagoon, range(0.66, 1.22)), scale(whitewater, foam));
        const fade = min(1, t * 1.52 + abs(v) ** 2 * 0.54);
        c = plus(scale(c, 1 - fade), scale([0.019, 0.133, 0.178], fade));
        const k = wash.v([x + range(-0.079, 0.079), centre + d + range(-0.103, 0.103), h], c);
        if (i && j) wash.q(k - 18, k - 1, k, k - 17);
      }
    }
  }
  for (let j = 0; j < 4350; j++) {
    const a = range(0, tau),
      t = random() ** 1.8,
      s = j % 2 ? 1 : -1,
      x = -2.14 + t * 21,
      y = s * (1.105 + 4.86 * t + 0.15 * sin(18 * t) + range(-0.28, 0.32)),
      h = (1 - t) * random() ** 3 * 0.385 + range(0.005, 0.093),
      c = scale(whitewater, range(0.22, 1.25)),
      w = range(0.004, 0.033) * (1 - 0.66 * t);
    const v = spray.v([x - w, y, h], c);
    spray.v([x, y, h + w], c);
    spray.v([x + w * 1.6, y, h + w * 0.41], c);
    spray.v([x, y, h - w], c);
    spray.q(v, v + 1, v + 2, v + 3);
  }
  const tail = new Geo();
  for (let i = 0; i < 605; i++) {
    const u = random() ** 1.8,
      x = 0.22 + u * 3.87,
      y = -0.19 + u * range(-0.82, 0.38),
      h = (1 - u) * range(-0.092, 0.217) - 0.055;
    const c = scale(whitewater, range(0.27, 1.28)),
      s = range(0.004, 0.035) * (1 - 0.66 * u),
      k = tail.v([x - s, y, h], c);
    tail.v([x, y, h + s], c);
    tail.v([x + 2 * s, y, h], c);
    tail.v([x, y, h - s], c);
    tail.q(k, k + 1, k + 2, k + 3);
  }
  const fan = await mount(tail, "Spray off board", board, turbulence);
  const foamObj = await mount(wash, "Diverging wake", root, turbulence),
    droplets = await mount(spray, "Salt spray", root, turbulence);
  if (!look.useVideo) {
    // Conform the trailing foam to the passing swells, retaining a raised ridge.
    const wrap = foamObj.modifiers.new("Follow swell", "SHRINKWRAP");
    wrap.target = surfaceObject;
    wrap.wrap_method = "PROJECT";
    wrap.use_project_z = true;
    wrap.use_positive_direction = true;
    wrap.use_negative_direction = true;
    wrap.offset = 0.098;
  }
  for (let [o, g] of [
    [foamObj, wash],
    [droplets, spray],
    [fan, tail],
  ]) {
    o.shape_key_add({ name: "Base" });
    for (let n = 0; n < 3; n++) {
      const key = o.shape_key_add({ name: "Churn " + n }),
        p = new Float32Array(g.p);
      for (let i = 0; i < p.length; i += 3) {
        const r = o !== foamObj ? Math.floor(i / 12) : Math.floor(i / 3);
        p[i] += 0.124 * sin(2.51 * r + n * 2.1);
        p[i + 1] += 0.13 * sin(9.14 * r + n * 2.05);
        p[i + 2] += (o === droplets ? 0.09 : 0.063) * sin(3.2 * r + n * 2.16);
      }
      key.data.foreach_set("co", p);
      for (let frame = 1; frame <= 193; frame += 2) {
        key.value = 0.5 + 0.5 * sin((tau * (frame - 1) * (n + 12)) / 192 + n * 2.1);
        key.keyframe_insert("value", { frame });
      }
    }
  }
}

if (look.gulls) {
  // Local +X is the beak. The wings flex at the wrist, then the tips follow.
  const feathers = colourMat("Gull | slate mantle and pale breast");
  function birdMesh() {
    const g = new Geo(),
      up = [],
      down = [],
      fold = [];
    const white = [0.81, 0.795, 0.733],
      grey = [0.325, 0.375, 0.428],
      dark = [0.027, 0.026, 0.032];
    const v = (p, c, lift = 0, flex = 0) => {
      const i = g.v(p, c);
      const [x, y, z] = p;
      up.push(x - 0.034 * lift, y * (1 - 0.18 * lift), z + 0.434 * lift);
      down.push(x + 0.057 * lift, y * (1 - 0.14 * lift), z - 0.416 * lift);
      fold.push(x - 0.07 * flex, y * (1 - 0.27 * flex), z - 0.245 * flex);
      return i;
    };
    const rings = [
      [-0.223, 0.012, -0.01],
      [-0.139, 0.048, 0.002],
      [-0.048, 0.074, 0.007],
      [0.069, 0.071, 0.003],
      [0.131, 0.044, 0.024],
      [0.184, 0.049, 0.043],
      [0.228, 0.029, 0.041],
      [0.237, 0.013, 0.04],
      [0.289, 0.006, 0.029],
    ];
    for (let i = 0; i < rings.length; i++)
      for (let j = 0; j <= 10; j++) {
        const [x, r, h] = rings[i],
          a = (tau * j) / 10;
        let k = v(
          [x, r * cos(a), h + r * 1.12 * sin(a)],
          i >= 7 ? [0.68, 0.321, 0.035] : sin(a) > 0.26 && i < 5 ? grey : white,
        );
        if (i && j) g.q(k - 12, k - 11, k, k - 1);
      }
    for (const s of [-1, 1]) {
      const k = v([-0.09, s * 0.012, 0], white);
      v([-0.24, s * 0.099, -0.003], white);
      v([-0.265, s * 0.057, -0.002], white);
      v([-0.263, 0, -0.002], white);
      g.q(k, k + 1, k + 2, k + 3);
      // Span station, sweep, half chord and dihedral.
      const wing = [
        [0.032, 0, 0.089, 0.009],
        [0.117, -0.01, 0.102, 0.049],
        [0.229, -0.026, 0.105, 0.1],
        [0.335, 0.033, 0.089, 0.135],
        [0.411, 0.063, 0.078, 0.115],
        [0.53, 0.036, 0.059, 0.053],
        [0.608, -0.012, 0.041, 0.018],
        [0.707, -0.121, 0.003, -0.012],
      ];
      for (let j = 0; j < wing.length; j++) {
        let [y, x, r, z] = wing[j],
          weight = (y / 0.71) ** 1.17,
          bend = max(0, (y - 0.33) / 0.38);
        const first = g.p.length / 3;
        for (let l = 0; l <= 8; l++) {
          const a = (tau * l) / 8,
            tint = j >= 6 ? dark : j === 5 && l < 4 ? grey : l < 4 ? grey : white;
          const i = v([x + r * cos(a), s * y, z + r * 0.178 * sin(a)], tint, weight, bend);
          if (j && l) {
            if (s > 0) g.q(i - 10, i - 1, i, i - 9);
            else g.q(i - 10, i - 9, i, i - 1);
          }
        }
      }
      for (let j = 0; j < 5; j++) {
        let y = 0.52 + j * 0.032,
          x = 0.005 - j * 0.021,
          k = v([x + 0.065, s * y, 0.044 - j * 0.011], dark, 0.64, 0.48);
        v([x - 0.087, s * (y + 0.047), 0.03 - j * 0.014], dark, 0.78, 0.62);
        v([x - 0.098, s * (y + 0.04), 0.025 - j * 0.014], dark, 0.82, 0.67);
        v([x + 0.027, s * (y - 0.025), 0.037 - j * 0.009], dark, 0.62, 0.48);
        g.q(k, k + 1, k + 2, k + 3);
      }
    }
    return { g, up, down, fold };
  }
  // Heading, range, altitude, longitudinal speed, centre at 4 s, phase.
  const flight = [
    [1, 24, 12.65, 5.75, -1, 3.26],
    [1, 39, 15.87, 6.9, -8, 2.1],
    [-1, 72, 8.2, 8.85, 7, 3.8],
    [-1, 85, 10.26, 9.3, 15, 0.3],
    [1, 96, 4.29, 10.5, 4, 4.5],
  ];
  for (let i = 0; i < flight.length; i++) {
    const [sign, d, h, speed, x0, phase] = flight[i],
      { g, up, down, fold } = birdMesh();
    const bird = await g.build("Gull " + (i + 1) + " | glide", feathers, true);
    bird.shape_key_add({ name: "Soar" });
    bird.scale = i === 0 ? [1.17, 1.17, 1.17] : [1, 1, 1];
    const keys = [up, down, fold].map((p, j) => {
      const k = bird.shape_key_add({ name: ["Upstroke", "Downstroke", "Wrist"][j], from_mix: false });
      k.data.foreach_set("co", new Float32Array(p));
      return k;
    });
    for (let frame = 1; frame <= 193; frame++) {
      const time = (frame - 1) / 24,
        t = time - 4,
        a = t * 0.86 + phase,
        burst = max(0, sin(1.81 * t + phase)) ** 1.5,
        beat = tau * (2.92 + i * 0.071) * time + phase;
      bird.location = [
        x0 + sign * speed * t,
        i === 0 ? d - 5.8 * t + 1.73 * sin(a) + 7 * max(0, t - 1.9) : d + 5.4 * sin(a),
        i === 0
          ? h - 1.42 * t + 0.38 * sin(1.33 * t) + 0.06 * burst * cos(beat)
          : h + 1.29 * sin(0.787 * t + phase) + 0.055 * burst * cos(beat + 0.35),
      ];
      bird.rotation_euler = [
        sign * 0.39 * sin(a) - 0.085,
        i === 0 ? 0.12 : -0.073 * cos(0.787 * t + phase),
        (sign < 0 ? PI : 0) + sign * atan2(i === 0 ? -5.8 + 1.48 * cos(a) : 4.64 * cos(a), speed),
      ];
      for (const field of ["location", "rotation_euler"]) bird.keyframe_insert(field, { frame });
      const weights = [
        burst * max(0, sin(beat)),
        burst * max(0, -sin(beat)),
        burst * (0.5 + 0.48 * cos(beat)),
      ];
      keys.forEach((k, j) => {
        k.value = weights[j];
        k.keyframe_insert("value", { frame });
      });
    }
  }
}

const world = D.worlds.new("High sun | Kloofendal");
sc.world = world;
world.use_nodes = true;
{
  const t = world.node_tree,
    bg = t.nodes["Background"],
    tc = node(t, "TexCoord", -1320, 0),
    map = node(t, "Mapping", -1100, 0),
    env = node(t, "TexEnvironment", -850, 0);
  env.image = bitmap("daylight.hdr");
  map.inputs["Rotation"].default_value = [0, 0, -3.49];
  wire(t, tc.outputs["Generated"], map.inputs[0]);
  wire(t, map.outputs[0], env.inputs[0]);
  // Limit the panoramic sun's contribution, then light the foreground with a separate Sun.
  const sky = node(t, "VectorMath", -560, 120);
  sky.operation = "MINIMUM";
  sky.inputs[1].default_value = [1.45, 1.56, 1.77];
  wire(t, env.outputs[0], sky.inputs[0]);
  wire(t, sky.outputs[0], bg.inputs[0]);
  const sat = node(t, "HueSaturation", -327, 0);
  sat.inputs["Saturation"].default_value = 1.18;
  t.links.remove(bg.inputs[0].links[0]);
  wire(t, sky.outputs[0], sat.inputs["Color"]);
  wire(t, sat.outputs[0], bg.inputs[0]);
  bg.inputs[1].default_value = look.skyFill;
}

const sun = link("14:30 • sun", D.lights.new("June", "SUN"));
sun.data.energy = look.sunEnergy;
sun.data.use_shadow_jitter = true;
sun.data.color = [1, 0.907, 0.778];
sun.data.angle = look.sunAngle;
sun.rotation_euler = Vector(look.sunDirection).to_track_quat("-Z", "Y").to_euler();
const cam = link("Dolly | " + look.lensMM + " mm", D.cameras.new("Vertical 9x16"));
sc.camera = cam;
cam.data.lens = look.lensMM;
cam.data.clip_end = 350;
sc.frame_start = 1;
sc.frame_end = 192;
sc.render.fps = 24;
for (let f = 1; f <= 193; f += 4) {
  let t = ((f - 1) / 192) * tau;
  const motion = look.cameraMotion;
  cam.location = [
    -0.66 * motion * cos(t),
    0.67 * motion * sin(t),
    look.cameraHeight + 0.071 * motion * sin(t - 0.7),
  ];
  cam.rotation_euler = [
    PI / 2 + 0.189 + 0.009 * motion * sin(t - 0.2),
    0.003 * motion * cos(t),
    -0.028 - 0.021 * motion * cos(t),
  ];
  for (let k of ["location", "rotation_euler"]) cam.keyframe_insert(k, { frame: f });
}
sc.frame_set(1);
sc.view_settings.view_transform = "AgX";
sc.view_settings.look = "AgX - Medium High Contrast";
sc.view_settings.exposure = 0.38;
sc.eevee.taa_render_samples = look.samples;

{
  seed = look.seed;
  // Second Psychoscript pass: growth pattern, folded leaflets and gusts.
  const bark = D.materials["Coconut palm | leaf scars"],
    wood = D.materials["Salt weathered timber"];
  const sea = D.objects["08 • Breakers"];
  sea.visible_shadow = false;
  sc.camera.data.clip_end = 980;

  D.objects["07 • Dunes"].scale = [1, 1, 1.642];
  if (look.useVideo) {
    sea.location = [-38, 0, 1.05];
    sea.scale = [1.286, 1, 1.015];
    let seaTree = sea.data.materials[0].node_tree;
    let tex = seaTree.nodes.get("Image Texture"),
      em = seaTree.nodes.get("Emission");
    let coord = node(seaTree, "TexCoord", -1200, -400),
      sep = node(seaTree, "SeparateXYZ", -980, -400),
      ramp = node(seaTree, "MapRange", -740, -400);

    wire(seaTree, coord.outputs["UV"], sep.inputs[0]);
    wire(seaTree, sep.outputs[1], ramp.inputs[0]);
    ramp.inputs[1].default_value = 1 - 815 / 1280;
    ramp.inputs[2].default_value = 1 - 788 / 1280;

    const surf = sea.data.materials[0];
    surf.surface_render_method = "BLENDED";
    const clear = node(seaTree, "BsdfTransparent", -20, -170),
      mix = node(seaTree, "MixShader", 255, 20),
      out = seaTree.nodes["Material Output"];
    out.location = [515, 20];
    seaTree.links.remove(out.inputs[0].links[0]);
    wire(seaTree, ramp.outputs[0], mix.inputs[0]);
    wire(seaTree, em.outputs[0], mix.inputs[1]);
    wire(seaTree, clear.outputs[0], mix.inputs[2]);
    wire(seaTree, mix.outputs[0], out.inputs[0]);
  }
  const leaf = material("Fronds | sun and shade", [0.05, 0.08, 0.008], 0.48),
    lt = leaf.node_tree,
    bs = lt.nodes["Principled BSDF"];
  let vc = node(lt, "VertexColor", -670, 270);
  vc.layer_name = "Color";
  wire(lt, vc.outputs[0], bs.inputs["Base Color"]);
  wire(lt, vc.outputs[0], bs.inputs["Emission Color"]);
  bs.inputs["Emission Strength"].default_value = look.leafGlow;
  bs.inputs["Specular IOR Level"].default_value = 0.17;
  // Backlit leaf tissue scatters part of the sunlight. Keep a distinct glossy cuticle.
  const out = lt.nodes["Material Output"],
    trans = node(lt, "BsdfTranslucent", 10, -420),
    split = node(lt, "MixShader", 340, 180);
  out.location = [570, 180];
  lt.links.remove(out.inputs[0].links[0]);
  wire(lt, vc.outputs[0], trans.inputs[0]);
  wire(lt, trans.outputs[0], split.inputs[2]);
  wire(lt, bs.outputs[0], split.inputs[1]);
  split.inputs[0].default_value = 0.31;
  wire(lt, split.outputs[0], out.inputs[0]);
  const trunks = new Geo(),
    under = new Geo(),
    husk = new Geo();
  // Each pinna has a midrib and two faces. A twist in its local frame breaks up
  // the reflections along it. Taper and colour change towards the thin dry tip.
  function blade(g, fn, width, n, color, fold, old = 0) {
    let k;
    const twist = range(-0.94, 0.94),
      rip = range(0.02, 0.2),
      scar = range(0.65, 1.08),
      sun = range(0.8, 1.24);
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        [p, side] = fn(t),
        w =
          width *
          pow(sin(0.34 + 2.795 * t), 0.78) *
          (1.12 - 0.33 * t) *
          (1 + rip * sin(21 * t + twist)),
        dry = max(0, (t - scar) * 3) * old,
        lit = (0.39 + 0.72 * Math.sqrt(t)) * sun,
        c = plus(scale(color, lit * (1 - 0.64 * dry)), scale([0.274, 0.137, 0.037], dry)),
        dir = plus(side, [0, 0, twist * t + 0.12 * sin(5 * t + twist)]),
        i = g.v(plus(p, scale(dir, -w)), scale(c, 0.73));
      g.v(plus(p, [0, 0, w * fold]), scale(c, 1.29));
      g.v(plus(p, scale(dir, w)), c);
      if (j) {
        g.q(k, k + 1, i + 1, i);
        g.q(k + 1, k + 2, i + 2, i + 1);
      }
      k = i;
    }
  }
  function palm(x, y, H, dx, dy, s, count) {
    const phase = range(0, tau),
      base = point(x, y, 0.045),
      thick = (H > 10 || H < 9 ? 0.77 : 0.95) * s;
    const axis = (t) =>
      plus(base, [dx * t ** 1.8 + 0.078 * sin(t * 5 + phase), dy * t + 0.19 * sin(3 * t), t * H]);
    // Raised scars vary in pitch, radial profile and orientation down the trunk.
    let prev = 0,
      sections = Math.round(H / 0.124),
      sides = 26;
    for (let i = 0; i <= sections * 3; i++) {
      const t = i / (sections * 3),
        ridge = i % 3,
        center = axis(t),
        offset = range(-0.003, 0.003),
        r =
          (0.14 +
            0.126 * exp(-18 * t) +
            0.088 * exp(-((t - 0.97) ** 2) * 950) +
            0.012 * sin(t * 9 + phase) +
            offset +
            [0.006, -0.003, -0.002][ridge]) *
          thick;
      for (let j = 0; j < sides; j++) {
        const a = (tau * j) / sides,
          rad = r * (1 + 0.027 * sin(a * 7 + phase) + 0.014 * cos(5 * a - i * 0.13)),
          p = plus(center, [
            cos(a) * rad,
            sin(a) * rad,
            0.016 * sin(a + phase + 5 * t) + 0.008 * cos(4 * a + t * 14) + range(-0.003, 0.003),
          ]),
          v = trunks.v(p);
        if (i) {
          const next = j + 1 === sides ? v - sides + 1 : v + 1;
          trunks.q(v - sides, next - sides, next, v, j / sides, prev, 1 / sides, (t * H) / 1.12 - prev);
        }
      }
      prev = (t * H) / 1.12;
    }
    const head = axis(1),
      g = new Geo(),
      stems = new Geo();
    // Remnants of old sheaths sit between the trunk and the living crown.
    for (let j = 0; j < 68; j++) {
      let a = j * 2.39996 + phase,
        h = range(0.15, 0.83) * s,
        rad = 0.18 * s,
        l = range(0.13, 0.46) * s;
      let p = plus(head, [rad * cos(a), rad * sin(a), -h]);
      blade(
        husk,
        (u) => [
          plus(p, [cos(a) * l * u * 0.58, sin(a) * l * u * 0.58, l * u * (1.05 - 0.47 * u)]),
          [-sin(a), cos(a), 0],
        ],
        range(0.041, 0.122) * s,
        4,
        scale([0.173, 0.086, 0.029], range(0.28, 1.23)),
        0.52,
        1,
      );
    }
    for (let j = 0; j < count; j++) {
      let t = (j / (count - 1)) ** 0.92,
        angle = phase + j * 2.39996 + range(-0.28, 0.28),
        A = [cos(angle), sin(angle), 0],
        B = [-sin(angle), cos(angle), 0];
      const L = s * range(2.26, 3.24) * (0.61 + 0.385 * sin(t * PI)),
        theta = 1.45 - t * 1.805 + range(-0.29, 0.29),
        bend = range(0.85, 1.66) + t * 0.11,
        wind = range(-0.48, 0.46),
        roll = range(-0.43, 0.43),
        old = t > 0.87 && random() < 0.57;
      function stem(u) {
        const a = theta - u * bend,
          r = ((sin(theta) - sin(a)) * L) / bend,
          z = ((cos(a) - cos(theta)) * L) / bend;
        return plus(plus(scale(A, r + 0.06), scale(B, wind * u * u)), [
          0.165 * u * u,
          0,
          z + 0.31 - t * 0.64,
        ]);
      }
      let rib = [],
        rad = [];
      for (let i = 0; i <= 18; i++) {
        rib.push(stem(i / 18));
        rad.push(s * (0.032 - (0.03 * i) / 18));
      }
      tube(stems, rib, rad, 6);
      let color = old
        ? [0.184, 0.102, 0.037]
        : [range(0.054, 0.096), range(0.078, 0.158), range(0.009, 0.027)];
      color = scale(color, (1.18 - 0.48 * t) * range(0.69, 1.3));
      const N = count > 20 ? 78 : 55;
      for (let sign of [-1, 1]) {
        const spread = range(0.8, 1.1),
          tw = range(0, tau);
        for (let i = 0; i < N; i++) {
          const f = 0.142 + (0.854 * (i + random() * 0.88)) / N;
          if (random() < (old ? 0.19 : 0.035)) continue;
          const root = stem(f),
            slope = theta - f * bend,
            bunch = 0.17 * sin(i * 0.69 + tw) + 0.112 * cos(i * 0.32 + tw),
            len =
              s *
              spread *
              range(0.87, 1.09) *
              (0.36 + 0.585 * sin(PI * f ** 0.71)) *
              (1 - 0.36 * f ** 3) *
              (random() < 0.047 ? 0.54 : 1),
            droop = 0.62 + 0.24 * t + 0.095 * f + sign * roll + bunch + range(-0.29, 0.303),
            along = plus(scale(A, cos(slope)), [0, 0, sin(slope)]),
            sweep = 0.16 + f * 0.84 + 0.46 * bunch + range(-0.29, 0.29),
            width = (N > 60 ? 0.0163 : 0.021) * s * range(0.66, 1.45),
            col = scale(color, range(0.74, 1.33) * (1 + 0.63 * bunch));
          blade(
            g,
            (u) => {
              const reach = u * len,
                sideways = sign * reach * (0.93 - 0.36 * u - 0.07 * t - 0.17 * f + 0.28 * bunch);
              return [
                plus(
                  root,
                  plus(
                    scale(along, sweep * reach * (1 - 0.23 * u)),
                    plus(scale(B, sideways), [
                      reach * u * 0.135,
                      0,
                      reach * (0.19 - droop * (-0.12 + 1.06 * u) - 0.15 * t),
                    ]),
                  ),
                ),
                plus(along, scale(B, 0.3 * sin(i * 0.43 + u * 3.1))),
              ];
            },
            width,
            6,
            col,
            0.49,
            old ? 1 : 0.53,
          );
        }
      }
    }
    return [g, head, phase, stems];
  }

  let palms = [
    [-4.09, -2.16, 9.76, 0.08, 0.1, 1.0, 32],
    [4.69, -1.37, 8.61, -1.34, 0.42, 0.84, 24],
    [5.24, -1.66, 11.72, 0.12, -0.16, 1.02, 30],
    [6.22, -0.54, 10.23, -0.24, 0.45, 0.88, 23],
    [7.92, -0.71, 12.26, -0.12, 0.19, 1, 21],
    [8.41, -0.57, 9.45, -1.26, 0.34, 0.92, 18],
    [-7.92, -0.27, 8.91, -0.22, 0.3, 0.95, 25],
    [-11.21, 0.02, 9.05, 0.2, 0.3, 0.96, 19],
  ];
  for (let i = 0; i < palms.length; i++) {
    let [g, head, phase, ribs] = palm(...palms[i]);
    let o = await g.build("Crown " + (i + 1), leaf, true);
    o.location = head;
    if (i < 6) {
      o.shape_key_add({ name: "Rest" });
      for (let n = 0; n < 2; n++) {
        const key = o.shape_key_add({ name: n ? "Gust" : "Breeze" }),
          pos = new Float32Array(g.p);
        for (let q = 0; q < pos.length; q += 3) {
          let u = (Math.floor(q / 9) % 7) / 6,
            blade = Math.floor(q / 63),
            wind =
              look.wind *
              u *
              u *
              (0.028 +
                0.043 * sin(blade * 0.105 + phase + 3 * n) +
                0.018 * sin(blade * 0.7 + n * 1.25));
          pos[q] += wind * (n ? -0.74 : 1);
          pos[q + 1] += wind * (n ? 0.91 : 0.28);
          pos[q + 2] += wind * (n ? 1 : 0.59);
        }
        key.data.foreach_set("co", pos);
        for (let frame = 1; frame <= 193; frame += 4) {
          let a = ((frame - 1) * tau) / 192;
          key.value = 0.5 + 0.36 * sin((n + 4) * a + phase) + 0.13 * sin(9 * a + n);
          key.keyframe_insert("value", { frame });
        }
      }
    }
    let ribsObj = await ribs.build("Veins " + (i + 1), wood, true);
    ribsObj.parent = o;
    for (let f = 1; f <= 193; f += 4) {
      let t = ((f - 1) * tau) / 192;
      o.rotation_euler = [
        0.018 * sin(2 * t + phase) + 0.012 * cos(5 * t),
        0.026 * sin(3 * t + phase) + 0.013 * cos(5 * t + phase),
        0.021 * sin(4 * t + phase),
      ].map((v) => look.wind * v);
      o.keyframe_insert("rotation_euler", { frame: f });
    }
  }
  await trunks.build("Leaning trunks", bark, true);
  await husk.build("Old sheaths", leaf, true);
  // Mature central rosettes, young side shoots and salt-browned grass at the base.
  for (let x of [-4.8, 4.18, 7.79]) {
    for (let k = 0; k < 34; k++) {
      const xx = x + range(0.04, 2.38),
        yy = range(-3.06, -0.34),
        root = point(xx, yy, 0.12);
      const sz = k < 7 ? range(0.58, 1.08) : range(0.22, 0.62),
        tint = range(0.53, 1.18),
        hue = range(0.53, 1.01);
      for (let j = 0; j < 35; j++) {
        let t = (j + 0.21) / 35,
          a = j * 2.39996 + range(-0.31, 0.31),
          l = sz * range(0.75, 1.27),
          dry = t > 0.72 && random() < 0.58,
          clr = dry ? [0.223, 0.115, 0.033] : [hue * 0.107, 0.134, range(0.009, 0.051)];
        const flex = range(0.42, 0.91),
          lean = range(0.35, 0.76);
        blade(
          under,
          (u) => [
            plus(root, [
              l * u * cos(a) * t * 0.79,
              l * u * sin(a) * t * 0.79,
              l * u * (1 - lean * t - flex * t * u),
            ]),
            [-sin(a), cos(a), 0.25 * sin(a * 7 + u * 5)],
          ],
          range(0.026, 0.062),
          7,
          scale(clr, tint * range(0.53, 1.43)),
          0.59,
          1,
        );
      }
    }
    for (let k = 0; k < 72; k++) {
      const root = point(x + range(0.08, 2.47), range(-3.12, -0.32), 0.127);
      for (let j = 0; j < 15; j++) {
        const a = tau * random(),
          l = range(0.075, 0.36),
          d = range(0.12, 0.77);
        blade(
          under,
          (u) => [
            plus(root, [l * u * u * cos(a) * d, l * u * u * sin(a) * d, l * u * (1 - 0.69 * u * d)]),
            [-sin(a), cos(a), 0],
          ],
          0.006,
          4,
          scale([0.148, 0.132, 0.029], range(0.45, 1.29)),
          0.16,
          1,
        );
      }
    }
  }

  await under.build("Beach agaves", leaf, true);
  sc.eevee.use_raytracing = true;
  sc.eevee.fast_gi_method = "AMBIENT_OCCLUSION_ONLY";
  sc.eevee.fast_gi_distance = 2.1;
  sc.eevee.ray_tracing_options.trace_max_roughness = 0;
}
{
  // A soft lens veil at the sunward edge. Vertex colours contain linear light.
  const sc = C.scene,
    mesh = D.meshes.new("Optical veil"),
    veil = D.objects.new(mesh.name, mesh);
  sc.collection.objects.link(veil);
  veil.visible_shadow = false;
  let pos = [],
    colors = [],
    faces = [];
  for (let j = 0; j <= 100; j++)
    for (let i = 0; i <= 68; i++) {
      let x = i * 0.02 - 0.68,
        z = j * 0.02 - 0.6;
      let v = pos.length / 3,
        rr = Math.hypot(x + 0.49, z - 0.892);
      let f = 0.37 * Math.exp(-rr * 7.1) + 0.091 * Math.exp(-Math.hypot(x + 0.47, z - 0.005) * 8.7);
      pos.push(3 * x, 3, 2.1 + 3 * z);
      colors.push(f, f * 0.824, f * 0.584, 1);
      if (i && j) faces.push(v - 70, v - 69, v, v - 1);
    }
  await bulk.mesh_upload({
    object: veil.name,
    positions: new Float32Array(pos),
    face_sizes: new Int32Array(faces.length / 4).fill(4),
    face_vertices: new Int32Array(faces),
    colors: new Float32Array(colors),
    color_domain: "POINT",
  });
  let m = D.materials.new("Sun scatter");
  m.use_nodes = true;
  m.surface_render_method = "BLENDED";
  mesh.materials.append(m);
  let t = m.node_tree;
  t.nodes.clear();
  function n(name, x, y) {
    let a = t.nodes.new("ShaderNode" + name);
    a.location = [x, y];
    return a;
  }
  let vs = n("VertexColor", -560, 0),
    tr = n("BsdfTransparent", -290, -130),
    em = n("Emission", -290, 50),
    add = n("AddShader", -40, 50),
    out = n("OutputMaterial", 210, 50);
  vs.layer_name = "Color";
  t.links.new(vs.outputs[0], em.inputs[0]);
  t.links.new(em.outputs[0], add.inputs[0]);
  t.links.new(tr.outputs[0], add.inputs[1]);
  t.links.new(add.outputs[0], out.inputs[0]);
  for (let name of ["Cast stone", "Salt weathered timber"]) {
    t = D.materials[name].node_tree;
    let bs = t.nodes["Principled BSDF"],
      noise = n("TexNoise", -900, 0),
      coord = n("TexCoord", -1190, 0),
      bump = n("Bump", -450, -140),
      mix = n("MixRGB", -510, 150);
    let base = Array.from(bs.inputs[0].default_value);
    mix.inputs[1].default_value = base.map((v, k) => (k === 3 ? 1 : v * 0.21));
    mix.inputs[2].default_value = base.map((v, k) => (k === 3 ? 1 : v * 1.6));
    noise.inputs["Scale"].default_value = name === "Salt weathered timber" ? 12 : 25;
    noise.inputs["Detail"].default_value = 5;
    bump.inputs["Strength"].default_value = 0.32;
    bump.inputs["Distance"].default_value = 0.011;
    t.links.new(coord.outputs["Object"], noise.inputs[0]);
    t.links.new(noise.outputs[0], bump.inputs["Height"]);
    t.links.new(bump.outputs[0], bs.inputs["Normal"]);
    t.links.new(noise.outputs[0], mix.inputs[0]);
    t.links.new(mix.outputs[0], bs.inputs[0]);
  }
  sc.frame_set(1);
  const stats = {
    objects: D.objects.length,
    quads: Array.from(D.objects)
      .filter((o) => o.type === "MESH")
      .reduce((n, o) => n + o.data.polygons.length, 0),
  };

  // Follow the animated lens with the optical veil.
  for (let f = 1; f <= 193; f += 4) {
    sc.frame_set(f);
    const p = sc.camera.location;
    veil.location = [p.x - 0.12, p.y, p.z - 2.1];
    veil.keyframe_insert("location", { frame: f });
  }
  sc.frame_set(1);
  sc.render.filepath = "//frames/";
  sc.render.image_settings.file_format = "PNG";
  sc.render.image_settings.color_mode = "RGB";
  sc.name = "Pacific | 14h30";
  return { ...stats, samples: look.samples, video: look.useVideo, boat: look.wakesurf, birds: look.gulls };
}
