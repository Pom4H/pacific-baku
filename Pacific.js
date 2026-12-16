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
  sunEnergy: 4.75,
  sunAngle: 0.012,
  sunDirection: [0.75, -0.63, -1],
  skyFill: 0.52,
  asphaltNormal: 0.72,
  leafGlow: 0.108,
  samples: 12,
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
  return m;
}
// A distant ocean strip for this camera. The noise travels along the beach normal.
// UV.y runs from the waterline to the horizon. Input colors are linear RGB.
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
  const uv = node(t, "TexCoord", -2050, 350).outputs["UV"];
  const split = node(t, "SeparateXYZ", -1820, 550);
  wire(t, uv, split.inputs[0]);
  const v = split.outputs[1],
    u = split.outputs[0];
  const clock = node(t, "Value", -2010, -410);
  clock.label = "Loop phase";
  for (let f = 1; f <= 193; f += 4) {
    clock.outputs[0].default_value = ((f - 1) * tau) / 192;
    clock.outputs[0].keyframe_insert("default_value", { frame: f });
  }
  const drift = node(t, "CombineXYZ", -1500, -470);
  wire(
    t,
    op("MULTIPLY", -1730, -330, op("SINE", -1940, -600, clock.outputs[0]), 0.012),
    drift.inputs[1],
  );
  wire(
    t,
    op("MULTIPLY", -1730, -650, op("COSINE", -1940, -810, clock.outputs[0]), 0.023),
    drift.inputs[2],
  );
  const offset = node(t, "VectorMath", -1260, -420);
  offset.operation = "ADD";
  wire(t, uv, offset.inputs[0]);
  wire(t, drift.outputs[0], offset.inputs[1]);
  function noise(x, y, sx, sy) {
    const n = node(t, "TexNoise", x, y),
      scale = node(t, "VectorMath", x - 215, y);
    scale.operation = "MULTIPLY";
    scale.inputs[1].default_value = [sx, sy, 30];
    wire(t, offset.outputs[0], scale.inputs[0]);
    wire(t, scale.outputs[0], n.inputs[0]);
    n.inputs["Scale"].default_value = 1;
    n.inputs["Detail"].default_value = 4.5;
    return n.outputs[0];
  }
  const swell = noise(-790, -450, 8, 2.4),
    chop = noise(-790, -930, 128, 44);
  const x = op("MULTIPLY", -1210, 680, u, 2.8);
  const flow = op("ADD", -850, 730, x, op("MULTIPLY", -1050, 390, v, 16.3));
  const phase = op("ADD", -640, 490, flow, op("MULTIPLY", -1120, -30, clock.outputs[0], 2));
  const wave = op(
    "SINE",
    -205,
    480,
    op("ADD", -410, 430, phase, op("MULTIPLY", -490, -315, swell, 4.8)),
  );
  const crest = op("ADD", 20, 390, wave, op("MULTIPLY", -210, -120, chop, 1.8));
  const foam = op(
    "MULTIPLY",
    510,
    270,
    remap(250, 300, crest, 1.69, 2.04),
    remap(260, 620, v, 0.47, 0.12),
  );
  const deep = mix(
    320,
    -100,
    remap(-15, -300, v, 0.12, 0.97),
    [0.012, 0.195, 0.214],
    [0.035, 0.1, 0.197],
  );
  const water = mix(580, -100, remap(110, -650, chop, 0.42, 0.8), deep, [0.101, 0.246, 0.375]);
  const breaks = mix(840, -90, foam, water, [0.93, 0.984, 1]);
  const haze = mix(1060, 30, remap(700, 580, v, 0.6, 1.03), breaks, [0.104, 0.213, 0.369]);
  const emission = node(t, "Emission", 1290, 25),
    out = node(t, "OutputMaterial", 1500, 25);
  wire(t, haze, emission.inputs[0]);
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

const street = surface("Sun-bleached bitumen", "asphalt_04", [0.729, 0.69, 0.65], look.asphaltNormal);
const bark = surface("Coconut palm | leaf scars", "palm_tree_bark", [0.59, 0.48, 0.41]);
const sand = surface("Dry sand", "coast_sand_02", [1.75, 1.71, 1.57], 0.55);
const mulch = surface("River stones", "gravel_ground_01", [0.5, 0.4, 0.32]);
const paint = material("Faded chalk", [0.61, 0.575, 0.49]),
  curb = material("Cast stone", [0.465, 0.413, 0.355]);
const wood = material("Salt weathered timber", [0.245, 0.19, 0.134]),
  rope = material("Manila rope", [0.18, 0.128, 0.071]);
const blue = radiance("Marine layer"),
  sea = look.useVideo ? radiance("Surf | moving plate", true) : makeSea();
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
const road = new Geo(),
  mark = new Geo(),
  kerb = new Geo(),
  beds = new Geo(),
  posts = new Geo(),
  cable = new Geo(),
  beach = new Geo();
box(road, -36, -29, -0.19, 72, 29, 0.19, 4.4);
for (let i = -9; i < 13; i++) {
  let x = i * 2.7 + 0.05;
  box(kerb, x, -0.18, -0.045, 2.687, 0.18, 0.19);
  for (let j = 0; j < 75; j++) {
    let l = 0.0655,
      y = -5.15 + j * l;
    if (random() < 0.034) continue;
    box(mark, x + range(-0.008, 0.008), y, 0.001, 0.083 + range(-0.005, 0.005), l + 0.0001, 0.001);
    if (i > -4 && i < 5) box(mark, x + 0.39, y - 9.83, 0.001, 0.084, l + 0.0001, 0.001);
  }
}
for (let x of [-4.8, 4.18, 7.79]) {
  box(beds, x, -3.3, 0, 2.55, 3.22, 0.109, 2.1);
  box(kerb, x - 0.1, -3.4, 0, 0.15, 3.33, 0.16);
  box(kerb, x + 2.52, -3.4, 0, 0.15, 3.33, 0.16);
  box(kerb, x + 0.05, -3.4, 0, 2.47, 0.16, 0.16);
}
for (let i = -10; i < 15; i++) {
  let x = 1.96 * i + 0.53;
  box(posts, x, 1.05, -0.13, 0.127, 0.127, 0.97);
  let path = [],
    rs = [];
  for (let j = 0; j <= 16; j++) {
    let t = j / 16;
    path.push(point(x + 0.07 + t * 1.96, 1.12, 0.74 - 0.117 * sin(t * PI)));
    rs.push(0.012);
  }
  tube(cable, path, rs, 7);
}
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
bevel(await posts.build("05 • Fence posts", wood), 0.009);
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
  for (const p of [
    [-98, 136, -13],
    [98, 136, -13],
    [98, 136, 2.1],
    [-98, 136, 2.1],
  ])
    ocean.v(p);
  ocean.q(0, 1, 2, 3);
}
await ocean.build("08 • Breakers", sea);
const sky = new Geo();
for (let j = 0; j <= 115; j++)
  for (let i = 0; i <= 100; i++) {
    let x = (i - 50) * 0.017,
      h = j * 0.015 - 0.012,
      glow = exp(-2.8 * Math.hypot(x + 0.54, h - 0.49)),
      haze = exp(-5.4 * max(h, 0));
    let col = [
      0.029 + haze * 0.45 + glow * 0.24,
      0.137 + haze * 0.63 + glow * 0.3,
      0.425 + haze * 0.62 + glow * 0.27,
    ];
    let air = exp(-5 * Math.hypot(x + 0.57, h - 0.91)) * 0.68 + 0.065 * exp(-9 * abs(h - 0.015));
    col = plus(col, [air, air * 0.87, air * 0.69]);
    let k = sky.v([x * 172, 172, 2.12 + h * 172], col);
    if (i && j) sky.q(k - 102, k - 101, k, k - 1);
  }
await sky.build("09 • Pacific sky", blue);
const world = D.worlds.new("Coastal skylight");
sc.world = world;
world.use_nodes = true;
world.node_tree.nodes["Background"].inputs[0].default_value = [0.247, 0.369, 0.586, 1];
world.node_tree.nodes["Background"].inputs[1].default_value = look.skyFill;
const sun = link("14:30 • sun", D.lights.new("June", "SUN"));
sun.data.energy = look.sunEnergy;
sun.data.color = [1, 0.892, 0.734];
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
    -0.86 * motion * cos(t),
    0.84 * motion * sin(t),
    look.cameraHeight + 0.071 * motion * sin(t - 0.7),
  ];
  cam.rotation_euler = [
    PI / 2 + 0.189 + 0.009 * motion * sin(t - 0.2),
    0.003 * motion * cos(t),
    -0.028 - 0.029 * motion * cos(t),
  ];
  for (let k of ["location", "rotation_euler"]) cam.keyframe_insert(k, { frame: f });
}
sc.frame_set(1);
sc.view_settings.view_transform = "Standard";
sc.eevee.taa_render_samples = look.samples;

{
  seed = look.seed;
  // Second Psychoscript pass: growth pattern, folded leaflets and gusts.
  const bark = D.materials["Coconut palm | leaf scars"],
    wood = D.materials["Salt weathered timber"];
  const sea = D.objects["08 • Breakers"],
    sky = D.objects["09 • Pacific sky"];
  sky.visible_shadow = false;
  sea.visible_shadow = false;
  sky.scale = [1.6, 1.6, 1.065];
  sc.camera.data.clip_end = 550;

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
  const trunks = new Geo(),
    under = new Geo();
  function blade(g, fn, width, n, color, fold) {
    let k;
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        [p, side] = fn(t),
        w = width * pow(sin(0.21 + 2.92 * t), 0.55) * (0.94 + 0.26 * (1 - t));
      let i = g.v(plus(p, scale(side, -w)), scale(color, 0.68 + 0.31 * t));
      g.v(plus(p, [0, 0, w * fold]), scale(color, 1.12));
      g.v(plus(p, scale(side, w)), color);
      if (j) {
        g.q(k, k + 1, i + 1, i);
        g.q(k + 1, k + 2, i + 2, i + 1);
      }
      k = i;
    }
  }
  function palm(x, y, H, dx, dy, s, count) {
    let path = [],
      rs = [],
      phase = range(0, 6),
      origin = point(x, y, 0.06);
    for (let j = 0; j <= 148; j++) {
      let t = j / 148;
      path.push(
        plus(origin, [dx * t ** 1.75 + 0.115 * sin(5 * t + phase), dy * t + 0.15 * sin(3 * t), t * H]),
      );
      rs.push(
        (0.147 +
          0.114 * exp(-16 * t) +
          0.06 * exp(-((t - 0.97) ** 2) * 1300) +
          0.017 * sin(t * 9 + phase) +
          range(-0.006, 0.006)) *
          s *
          (H > 10 || H < 9 ? 0.77 : 0.95),
      );
    }
    tube(trunks, path, rs, 16, 1.25);
    let head = path[148],
      g = new Geo(),
      stems = new Geo();
    for (let j = 0; j < count; j++) {
      let t = j / (count - 1),
        angle = phase + j * 2.39996 + range(-0.19, 0.19),
        A = [cos(angle), sin(angle), 0],
        B = [-sin(angle), cos(angle), 0];
      let L = s * range(2.42, 3.56) * (0.76 + 0.24 * sin(t * PI)),
        theta = 1.5 - t * 1.95 + range(-0.23, 0.25),
        bend = range(0.84, 1.63) + t * 0.16;
      let wind = range(-0.36, 0.41),
        rot = range(-0.4, 0.4);
      function stem(u) {
        let a = theta - u * bend,
          r = ((sin(theta) - sin(a)) * L) / bend,
          z = ((cos(a) - cos(theta)) * L) / bend;
        return plus(plus(scale(A, r + 0.075), scale(B, wind * u * u)), [0, 0, z + 0.31 - t * 0.64]);
      }
      let rib = [],
        rad = [];
      for (let i = 0; i <= 14; i++) {
        rib.push(stem(i / 14));
        rad.push(s * (0.043 - (0.04 * i) / 14));
      }
      tube(stems, rib, rad, 5);
      let mature = t > 0.85 && random() < 0.58,
        clr = mature
          ? [0.162, 0.094, 0.028]
          : [range(0.058, 0.132), range(0.108, 0.179), range(0.007, 0.023)];
      clr = scale(clr, range(0.66, 1.14) * (1.12 - 0.33 * t));
      let N = count > 20 ? 46 : 32;
      for (let sign of [-1, 1])
        for (let i = 0; i < N; i++) {
          let f = 0.115 + (0.879 * (i + random() * 0.83)) / N,
            base = stem(f),
            slope = theta - f * bend;
          let len = range(0.78, 1.19) * s * (0.3 + 0.55 * sin(PI * f ** 0.72)) * (1 - 0.46 * f ** 4);
          let tilt = range(0.1, 0.56) + rot * sign + 0.28 * cos(f * 8 + phase) + 0.42 * t;
          let skew = 0.23 + 0.69 * f + range(-0.235, 0.235),
            color = scale(clr, range(0.61, 1.27));
          const along = plus(scale(A, cos(slope)), [0, 0, sin(slope)]);
          let across = plus(scale(B, sign), scale(along, -skew));
          let width = (N === 46 ? 0.029 : 0.039) * range(0.57, 1.31) * s;
          blade(
            g,
            (u) => {
              let reach = len * u,
                forward = scale(along, reach * skew * (1 - 0.21 * u));
              let sideways = scale(B, sign * reach * (0.85 - 0.33 * u - 0.19 * f));
              let drop = [0, 0, reach * (tilt - 0.99 * u - 0.26 * t - 0.12 * f)];
              return [
                plus(base, plus(forward, plus(sideways, drop))),
                plus(along, scale(B, 0.34 * sin(i * 0.78 + u * 3.1))),
              ];
            },
            width,
            4,
            color,
            0.45,
          );
        }
    }
    return [g, head, phase, stems];
  }
  let palms = [
    [-3.89, -2.16, 9.82, -0.37, 0.1, 1.03, 26],
    [4.56, -1.37, 8.8, -1.15, 0.42, 0.83, 19],
    [5.45, -1.66, 11.7, -0.22, -0.16, 0.99, 22],
    [6.22, -0.54, 10.9, 0.43, 0.45, 0.81, 19],
    [8.32, -1.55, 12.56, -0.56, 0.19, 1, 21],
    [9.31, -1.33, 9.75, 0.04, 0.34, 0.92, 18],
    [-7.68, -0.27, 9.12, -0.22, 0.3, 0.95, 23],
    [-10.56, 0.02, 9.05, 0.2, 0.3, 0.96, 19],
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
          let u = (Math.floor(q / 9) % 5) / 4,
            blade = Math.floor(q / 45),
            wind =
              look.wind *
              u *
              u *
              (0.041 + 0.051 * sin(blade * 0.14 + phase + 3 * n) + 0.031 * sin(blade * 0.7 + n * 1.25));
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
        0.028 * sin(2 * t + phase) + 0.012 * cos(5 * t),
        0.046 * sin(3 * t + phase) + 0.017 * cos(5 * t + phase),
        0.021 * sin(4 * t + phase),
      ].map((v) => look.wind * v);
      o.keyframe_insert("rotation_euler", { frame: f });
    }
  }
  await trunks.build("Leaning trunks", bark, true);
  for (let x of [-4.8, 4.18, 7.79])
    for (let k = 0; k < 18; k++) {
      let root = point(x + range(0.08, 2.4), range(-3.1, -0.28), 0.096);
      let sz = range(0.22, 0.91);
      for (let j = 0; j < 28; j++) {
        let t = j / 28,
          a = tau * random(),
          l = sz * range(0.76, 1.37);
        let col = scale([0.094, 0.139, 0.014], range(0.47, 1.78));
        blade(
          under,
          (u) => [
            plus(root, [l * u * cos(a) * t, l * u * sin(a) * t, l * u * (1 - 0.59 * t - 0.53 * t * u)]),
            [-sin(a), cos(a), 0],
          ],
          0.051,
          5,
          col,
          0.51,
        );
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
      let f = 0.225 * Math.exp(-rr * 7.7) + 0.033 * Math.exp(-Math.hypot(x + 0.45, z - 0.005) * 10);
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
  for (let name of ["Cast stone", "Faded chalk", "Salt weathered timber"]) {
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
  return { ...stats, samples: look.samples, video: look.useVideo };
}
