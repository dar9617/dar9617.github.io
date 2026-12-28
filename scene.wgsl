struct Scene {
  size: vec2f, time: f32, foot: f32,
  zenith: vec3f, night: f32,
  horizon: vec3f, lamp: f32,
  light: vec3f, phase: f32,
  sun: vec2f, look: f32, _pad: f32,
}
@group(0) @binding(0) var<uniform> s: Scene;

const WARM = vec3f(1.0, .76, .40);
const GROUND = .285;

@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

fn hash(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y);
}
fn fbm(p0: vec2f) -> f32 {
  var p = p0;
  var sum = 0.0;
  var amp = .5;
  for (var i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = mat2x2f(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    amp *= .5;
  }
  return sum;
}
// Antialiased "is inside": d is positive inside, in units of screen height.
fn cover(d: f32) -> f32 { return clamp(d * s.size.y + .5, 0.0, 1.0); }
fn box(p: vec2f, c: vec2f, h: vec2f) -> f32 {
  let d = h - abs(p - c);
  return min(d.x, d.y);
}

fn gradient(y: f32) -> vec3f { return mix(s.zenith, s.horizon, exp(-max(y - .34, 0.0) * 8.0)); }

fn sky(p: vec2f, asp: f32) -> vec3f {
  var c = gradient(p.y);
  let day = 1.0 - s.night;

  let g = floor(p * 70.0);
  let r = hash(g);
  if (r > .955) {
    let at = vec2f(hash(g + 11.0), hash(g + 23.0)) * .7 + .15;
    let twinkle = .65 + .35 * sin(s.time * (1.0 + r * 2.0) + r * 900.0);
    let d = length(fract(p * 70.0) - at);
    c += vec3f(.9, .93, 1.0) * smoothstep(.11, .0, d) * twinkle * s.night * hash(g + 5.0) * smoothstep(.35, .6, p.y);
  }

  let toSun = distance(p, vec2f(s.sun.x * asp, s.sun.y));
  c += s.horizon * (exp(-toSun * 7.0) * .30 + exp(-toSun * 26.0) * .35) * day;
  c = mix(c, vec3f(1.0, .97, .86), cover(.032 - toSun) * day);

  let wide = smoothstep(.7, 1.4, asp);
  let R = .036;
  let m = (p - vec2f(asp * mix(.84, .88, wide), mix(.855, .72, wide) - (1.0 - s.night) * .25)) / R;
  let mr = length(m);
  c += vec3f(.55, .62, .85) * exp(-mr * .55) * .22 * s.night * (.3 + .7 * sin(s.phase * 3.14159));
  if (mr < 1.05) {
    let n = vec3f(m, sqrt(max(0.0, 1.0 - mr * mr)));
    let a = s.phase * 6.28318;
    let lit = smoothstep(-.04, .14, dot(n, vec3f(sin(a), 0.0, -cos(a))));
    let face = vec3f(.98, .95, .86) * (.80 + .25 * fbm(m * 2.2 + 4.0));
    c = mix(c, mix(c + .015, face, lit), cover((1.0 - mr) * R) * s.night);
  }

  let q = vec2f(p.x * 1.5 + s.time * .006, p.y * 5.0);
  let n = fbm(q + fbm(q * .9 + 3.0) * .9);
  let band = smoothstep(.36, .48, p.y) * smoothstep(1.0, .55, p.y);
  // Thinner on the left, where the text sits.
  let k = smoothstep(.52, .86, n) * band * mix(.25, .85, smoothstep(.35, .75, p.x / asp) * wide);
  let cloud = mix(mix(s.horizon, vec3f(1), .55 * day), gradient(.5), .25) * mix(1.0, .8, s.night);
  return mix(c, cloud, k);
}

fn palm(p: vec2f, base: vec2f, height: f32, lean: f32) -> f32 {
  let sway = sin(s.time * .8 + base.x * 9.0) * .003;
  let t = clamp((p.y - base.y) / height, 0.0, 1.0);
  let x = base.x + (lean + sway) * t * t;
  var hit = cover(min(mix(.0055, .003, t) - abs(p.x - x), min(p.y - base.y, base.y + height - p.y)));
  var d = p - vec2f(base.x + lean + sway, base.y + height);
  if (dot(d, d) > .0144) { return hit; }
  d.y += dot(d, d) * 3.6; // every frond droops with distance
  for (var i = 0; i < 9; i++) {
    let a = f32(i) * .555 - .65 + .12 * hash(vec2f(base.x, f32(i))) + sway * 12.0 * f32(i % 3);
    let dir = vec2f(cos(a), sin(a));
    let along = dot(d, dir);
    let across = abs(d.x * dir.y - d.y * dir.x);
    let len = .088 + .014 * hash(vec2f(f32(i), base.x));
    let u = clamp(along / len, 0.0, 1.0);
    let leaf = .013 * sqrt(u) * (1.0 - u * u) * (.55 + .45 * step(.35, fract(along * 150.0 - across * 60.0)));
    hit = max(hit, cover(min(leaf - across + .0006, min(along, len - along))));
  }
  return hit;
}

@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2f(pos.x, s.size.y - pos.y) / s.size.y;
  let asp = s.size.x / s.size.y;
  let wide = smoothstep(.5, 1.5, asp);
  let hx = asp * mix(.62, .75, wide) - s.look * .022;
  let hs = mix(.68, 1.15, wide);
  var c = sky(p, asp);

  // Volcano
  let vx = p.x + s.look * .004;
  let slope = abs(vx - asp * mix(.3, .55, wide));
  let cone = .33 + min(.30 * exp(-slope * 3.4), .225 + .022 * noise(vec2f(vx * 22.0, 1.0))) * mix(.45, 1.0, wide);
  let gully = fbm(vec2f(vx * 14.0, p.y * 5.0)) - .5;
  let far = mix(s.horizon, vec3f(.20, .30, .46) * s.light, .52 + gully * .16);
  c = mix(c, mix(far, s.horizon, smoothstep(.46, .34, p.y) * .55), cover(cone - p.y));

  // Forested hills, each nearer and darker, with mist between them
  for (var i = 0; i < 3; i++) {
    let f = f32(i);
    let x = p.x + s.look * (.007 + f * .004);
    let h = .355 - f * .026 + .085 * (fbm(vec2f(x * (2.0 + f), 9.0 + f * 5.0)) - .4) + .010 * noise(vec2f(x * (55.0 + f * 20.0), f));
    let forest = vec3f(.13, .30, .24) * s.light * (.85 + .3 * fbm(p * vec2f(40.0, 60.0)));
    let mist = smoothstep(h - .055, h + .01, p.y);
    c = mix(c, mix(mix(s.horizon * .9, forest, .55 + f * .17), forest, mist * .4), cover(h - p.y));
  }

  // Flooded rice terraces that mirror the sky
  let gx = p.x + s.look * .02;
  let edge = GROUND + .012 * (noise(vec2f(gx * 3.0, 40.0)) - .5);
  let d = edge - p.y;
  if (d > -.002) {
    let bend = noise(vec2f(gx * 2.1, 3.0 + d * 2.5)) * 1.5 + noise(vec2f(gx * 6.0, 8.0)) * .28;
    let k = log(1.0 + max(d, 0.0) * 16.0) * 5.2 + bend;
    let fr = fract(k);
    let w = 83.2 / (1.0 + max(d, 0.0) * 16.0) / s.size.y; // one pixel, in units of k
    let bank = smoothstep(.60 - w, .60 + w, fr) * (1.0 - smoothstep(1.0 - w, 1.0, fr));
    let ripple = (noise(vec2f(gx * 50.0, p.y * 260.0 + s.time * .7)) - .5) * .012;
    let mirror = sky(vec2f(p.x + ripple, .36 + d * 1.5), asp) * mix(vec3f(.80, .90, .88), vec3f(.9), s.night);
    let rows = smoothstep(.45, .75, noise(vec2f(gx * 170.0, k * 9.0))) * (.25 + .5 * hash(vec2f(floor(k), 2.0)));
    let rice = vec3f(.42, .62, .24) * s.light;
    let glow = WARM * s.lamp * exp(-abs(p.x - hx + ripple * 3.0) * 13.0) * exp(-d * 11.0) * .75;
    let water = mix(mirror, rice, rows * .75) + glow;
    let grass = mix(vec3f(.40, .58, .20), vec3f(.13, .29, .13), smoothstep(.60, .92, fr)) * s.light * (.8 + .4 * noise(vec2f(gx * 240.0, p.y * 90.0)));
    c = mix(c, mix(water, grass, bank), cover(d));
  }

  // House, on a grassy knoll, between two coconut palms
  let base = vec2f(hx, GROUND - .012);
  let palmTone = vec3f(.11, .22, .13) * s.light;
  c = mix(c, palmTone * 1.15, palm(p, base + vec2f(.205 * hs, .0), .235 * hs * mix(.72, 1.0, wide), .035));
  let q = (p - base) / hs;
  let knoll = .012 * sqrt(max(0.0, 1.0 - pow(q.x / .30, 2.0))) + .002 * noise(vec2f(q.x * 200.0, 3.0));
  c = mix(c, mix(vec3f(.17, .34, .14), vec3f(.36, .54, .20), smoothstep(-.012, .012, q.y)) * s.light, cover(min(knoll - q.y, q.y + knoll)) * step(abs(q.x), .30));
  let wall = vec3f(.96, .90, .78) * s.light;
  let wood = vec3f(.36, .20, .13) * s.light;
  let y = q.y - .008;
  let e = vec2f(q.x, y);
  let ax = abs(q.x);
  c = mix(c, vec3f(.55, .52, .48) * s.light, cover(box(e, vec2f(0.0, .003), vec2f(.150, .005))));
  c = mix(c, wall * mix(.62, 1.0, smoothstep(.078, .045, y)) + WARM * s.lamp * .30 * smoothstep(.0, .07, y), cover(box(e, vec2f(0.0, .042), vec2f(.122, .036))));
  let lit = mix(vec3f(.16, .21, .27) * s.light, WARM * 1.12, s.lamp);
  for (var i = 0; i < 4; i++) {
    let wx = (f32(i) - 1.5) * .056 + sign(f32(i) - 1.5) * .008;
    let at = e - vec2f(wx, .043);
    c = mix(c, wood, cover(box(at, vec2f(0), vec2f(.0165, .0195))));
    let pane = min(box(at, vec2f(0), vec2f(.0138, .0168)), max(abs(at.x) - .0010, -1.0));
    c = mix(c, lit, cover(min(pane, abs(at.y - .005) - .0008)));
  }
  c = mix(c, wood, cover(box(e, vec2f(0.0, .034), vec2f(.0155, .027))));
  c = mix(c, mix(wood * 1.5, WARM * .95, s.lamp * .8), cover(min(box(e, vec2f(0.0, .034), vec2f(.0125, .024)), ax - .0009)));
  for (var i = 0; i < 4; i++) {
    let px = select(.141, .064, i == 1 || i == 2) * sign(f32(i) - 1.5);
    c = mix(c, wood * 1.25, cover(box(e, vec2f(px, .040), vec2f(.0024, .038))));
  }
  // Two-tier hipped roof
  let t1 = clamp((y - .074) / .036, 0.0, 1.0);
  let t2 = clamp((y - .110) / .058, 0.0, 1.0);
  let low = min(mix(.186, .098, pow(t1, .85)) - ax, min(y - .074, .1105 - y));
  let high = min(mix(.094, .046, pow(t2, .7)) - ax, min(y - .110, .168 - y));
  let tiles = .86 + .14 * step(.3, fract(y * 210.0)) - .10 * step(.82, fract(q.x * 150.0 + floor(y * 210.0) * .5));
  let roof = vec3f(.72, .33, .22) * s.light * tiles;
  c = mix(c, roof * mix(.72, 1.0, t1), cover(low));
  c = mix(c, roof * mix(.80, 1.12, t2), cover(high));
  c = mix(c, roof * .6, cover(box(e, vec2f(0.0, .1685), vec2f(.049, .0022))));
  c += WARM * s.lamp * .20 * exp(-length(e - vec2f(0.0, .03)) * 13.0);
  c = mix(c, palmTone, palm(p, base + vec2f(-.215 * hs, -.006), .285 * hs * mix(.72, 1.0, wide), -.045 * wide));

  // Fireflies over the water
  for (var i = 0; i < 14; i++) {
    let f = f32(i);
    let at = vec2f((hash(vec2f(f, 1.0)) * .9 + .05) * asp + .03 * sin(s.time * .23 + f * 2.0), .15 + .13 * hash(vec2f(f, 2.0)) + .012 * sin(s.time * .41 + f));
    let blink = pow(max(0.0, sin(s.time * .9 + f * 2.4)), 3.0);
    c += vec3f(.85, 1.0, .45) * blink * s.night * (smoothstep(.0022, .0, distance(p, at)) + .16 * exp(-distance(p, at) * 170.0));
  }

  // Tall grass in front, the dark bed for the time control
  for (var i = 0; i < 2; i++) {
    let f = f32(i);
    let top = s.foot + .014 - f * .016 + .02 * noise(vec2f(p.x * 3.0 + s.look * .08, f * 7.0));
    let up = max(p.y - top, 0.0);
    let x = (p.x + s.look * .035 + sin(s.time * .9 + p.x * 4.0 + f) * up * .16) * (95.0 - f * 25.0);
    let tall = .012 + .042 * hash(vec2f(floor(x), f));
    let blade = tall * (1.0 - abs(fract(x) - .5) * 2.0) - up;
    c = mix(c, mix(vec3f(.07, .19, .11), vec3f(.03, .10, .07), f) * (.35 + .65 * s.light), cover(blade));
  }

  c += (hash(pos.xy + fract(s.time) * 61.0) - .5) / 160.0;
  return vec4f(clamp(c, vec3f(0), vec3f(1)), 1.0);
}
