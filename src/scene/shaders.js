// Moves and lights the tiles. Between two figures every tile travels through a formation that fills the
// whole view; which one differs from change to change.

export const vertex = /* glsl */ `
  struct Mould {
    sampler2D places;
    sampler2D colours;
    sampler2D normals;
    sampler2D poses;
    float spacing;
    vec3 centre;
    float scale;
  };

  uniform Mould leaving;
  uniform Mould coming;
  uniform float change;      // 0 is the figure that leaves, 1 the one that comes
  uniform float changeTrail; // how much of the change a trail covers
  uniform int formation;
  uniform float seconds;
  uniform vec2 view;
  uniform vec3 pointer;      // place, and strength
  uniform vec3 shock;        // place, and seconds since the click

  varying vec3 vCorner;
  varying vec3 vNormal;
  varying mat3 vTurn;
  varying vec3 vSurface;
  varying vec3 vPlace;
  varying vec4 vColour;

  const float TAU = 6.2831853;
  const float SHUTTER = 0.045; // seconds a trail lasts
  const float STAGGER = 0.75;  // tiles leave one after the other

  vec4 hash(float n) {
    return fract(sin(vec4(n, n + 17.1, n + 41.7, n + 73.3) * 12.9898) * 43758.5453);
  }

  mat3 rotation(vec3 axis, float angle) {
    float s = sin(angle), c = cos(angle);
    vec3 a = axis * (1.0 - c);
    return mat3(
      a.x * axis + vec3(c, axis.z * s, -axis.y * s),
      a.y * axis + vec3(-axis.z * s, c, axis.x * s),
      a.z * axis + vec3(axis.y * s, -axis.x * s, c)
    );
  }

  mat4 pose(sampler2D poses, float shape) {
    int row = int(shape);
    return mat4(
      texelFetch(poses, ivec2(0, row), 0), texelFetch(poses, ivec2(1, row), 0),
      texelFetch(poses, ivec2(2, row), 0), texelFetch(poses, ivec2(3, row), 0)
    );
  }

  // Loose tiles circle the figure in a wide, tilted belt.
  vec3 belt(vec4 h, vec3 centre, float scale) {
    float angle = h.x * TAU + seconds * (0.12 + h.y * 0.25);
    float reach = 1.05 + h.z * h.z * 0.55;
    vec3 place = vec3(cos(angle) * reach, (h.w - 0.5) * 0.35, sin(angle) * reach);
    return centre + rotation(vec3(0.0, 0.0, 1.0), 0.35) * rotation(vec3(1.0, 0.0, 0.0), 0.3) * place * scale;
  }

  vec3 tornado(vec4 h, float time) {
    float height = fract(h.x + time * 0.16);
    float reach = 0.12 + pow(height, 1.7) * 3.4 + h.y * 0.35;
    float angle = h.z * TAU + time * (7.0 - height * 4.0) + height * 9.0;
    return vec3(
      cos(angle) * reach + sin(height * 5.0 + time * 1.7) * 0.5,
      (height - 0.5) * view.y * 1.35,
      sin(angle) * reach
    );
  }

  vec3 tunnel(vec4 h, float time) {
    float depth = fract(h.x + time * 0.3);
    float ring = floor(h.y * 26.0) / 26.0 * TAU;
    float angle = ring + depth * 3.5 + time * 0.4;
    float reach = 2.1 + sin(depth * 25.0 - time * 5.0) * 0.35;
    vec3 bend = vec3(sin(depth * 5.0 + time), cos(depth * 4.0 + time), 0.0) * (1.0 - depth) * 2.4;
    return vec3(cos(angle) * reach, sin(angle) * reach, mix(-26.0, 8.6, depth)) + bend;
  }

  vec3 galaxy(vec4 h, float time) {
    float reach = 0.25 + pow(h.x, 0.7) * 5.2;
    float arm = floor(h.y * 3.0) / 3.0 * TAU;
    float angle = arm + reach * 1.15 - time * 1.6 / (0.5 + reach * 0.35) + (h.z - 0.5) * 0.8;
    float lift = (h.w - 0.5) * 1.8 * exp(-reach * 0.9);
    return rotation(normalize(vec3(1.0, 0.0, 0.35)), 0.75) * vec3(cos(angle) * reach, lift, sin(angle) * reach);
  }

  vec3 ocean(vec4 h, float time) {
    float x = (h.x - 0.5) * view.x * 2.0;
    float z = mix(-10.0, 6.5, h.y);
    float swell = sin(x * 0.9 + time * 2.6) + sin(z * 0.8 - time * 3.1 + x * 0.4) + sin((x + z) * 1.7 + time * 2.0) * 0.4;
    return vec3(x, swell * 0.75 - 0.9, z);
  }

  vec3 helix(vec4 h, float time) {
    float along = h.x * 2.0 - 1.0;
    float strand = step(0.5, h.y) * 3.14159;
    float angle = along * 8.0 + time * 3.0 + strand;
    bool isRung = h.z < 0.3;
    float reach = isRung ? (h.w * 2.0 - 1.0) * 1.3 : 1.3 + (h.w - 0.5) * 0.25;
    if (isRung) angle = floor(along * 18.0) / 18.0 * 8.0 + time * 3.0;
    vec3 place = vec3(along * view.x * 0.85, cos(angle) * reach, sin(angle) * reach);
    return rotation(vec3(0.0, 0.0, 1.0), 0.42) * place;
  }

  vec3 supernova(vec4 h, float time, float progress) {
    float height = h.x * 2.0 - 1.0;
    float angle = h.y * TAU + time * 0.8;
    float flat_ = sqrt(1.0 - height * height);
    float shell = floor(h.z * 3.0) / 3.0;
    float reach = 1.0 + (shell + progress) * 4.2 + sin(angle * 7.0 + height * 9.0 + time * 4.0) * 0.18;
    return vec3(cos(angle) * flat_, height, sin(angle) * flat_) * reach;
  }

  vec3 formationPlace(vec4 h, float time, float progress) {
    if (formation == 0) return tunnel(h, time);
    if (formation == 1) return tornado(h, time);
    if (formation == 2) return galaxy(h, time);
    if (formation == 3) return supernova(h, time, progress);
    if (formation == 4) return helix(h, time);
    return ocean(h, time);
  }

  float progressOf(float delay, float at) {
    return clamp(at * (1.0 + STAGGER) - delay * STAGGER, 0.0, 1.0);
  }

  vec3 travel(vec3 start, vec3 end, vec4 h, float progress, float time) {
    if (progress <= 0.0) return start;
    if (progress >= 1.0) return end;
    vec3 way = formationPlace(h, time, progress);
    return progress < 0.5
      ? mix(start, way, smoothstep(0.0, 0.5, progress))
      : mix(way, end, smoothstep(0.5, 1.0, progress));
  }

  void main() {
    ivec2 cell = ivec2(gl_InstanceID % TILES_WIDE, gl_InstanceID / TILES_WIDE);
    vec4 h = hash(float(gl_InstanceID) * 0.37);
    vec4 oldPlace = texelFetch(leaving.places, cell, 0);
    vec4 newPlace = texelFetch(coming.places, cell, 0);
    vec3 oldNormal = texelFetch(leaving.normals, cell, 0).xyz;
    vec3 newNormal = texelFetch(coming.normals, cell, 0).xyz;
    bool wasLoose = oldPlace.w < 0.0;
    bool isLoose = newPlace.w < 0.0;
    mat4 oldPose = wasLoose ? mat4(leaving.scale) : pose(leaving.poses, oldPlace.w);
    mat4 newPose = isLoose ? mat4(coming.scale) : pose(coming.poses, newPlace.w);

    // A pulse runs over the resting figure and lifts its tiles off the surface.
    float beat = fract(seconds * 0.16) * 3.4 - 1.4;
    float oldPulse = exp(-pow((oldPlace.x * 0.6 + oldPlace.y - beat) * 5.0, 2.0));
    float newPulse = exp(-pow((newPlace.x * 0.6 + newPlace.y - beat) * 5.0, 2.0));
    vec3 start = wasLoose
      ? belt(h, leaving.centre, leaving.scale)
      : (oldPose * vec4(oldPlace.xyz + oldNormal * oldPulse * (0.02 + h.x * 0.07), 1.0)).xyz;
    vec3 end = isLoose
      ? belt(h, coming.centre, coming.scale)
      : (newPose * vec4(newPlace.xyz + newNormal * newPulse * (0.02 + h.x * 0.07), 1.0)).xyz;

    float delay = h.y * 0.55 + clamp(start.x / view.x + 0.5, 0.0, 1.0) * 0.45;
    float progress = progressOf(delay, change);
    float flight = sin(progress * 3.14159);
    vec3 place = travel(start, end, h, progress, seconds);
    vec3 before = travel(start, end, h, progressOf(delay, change - changeTrail), seconds - SHUTTER);

    // The pointer drills a whirling hole, a click sends out a shock wave.
    vec2 away = place.xy - pointer.xy;
    float push = exp(-dot(away, away) * 2.6) * pointer.z;
    vec2 outward = away / max(length(away), 0.001);
    place.xy += (outward * 0.55 + vec2(-outward.y, outward.x) * 0.45 * sin(seconds * 2.0 + h.x * TAU)) * push;
    place.z += push * (0.4 + h.w * 1.8);
    vec2 fromShock = place.xy - shock.xy;
    float reach = length(fromShock);
    float wave = exp(-pow((reach - shock.z * 6.0) * 2.2, 2.0)) * exp(-shock.z * 1.3);
    place += vec3(fromShock / max(reach, 0.001) * 0.7, 1.6 + h.z * 1.6) * wave;

    float loose = max(flight, max(push, wave));
    float oldSize = leaving.spacing * (wasLoose ? 0.35 + h.z * 0.9 : 0.94);
    float newSize = coming.spacing * (isLoose ? 0.35 + h.z * 0.9 : 0.94);
    float tumbling = (wasLoose || isLoose) ? 1.0 : 0.0;
    mat3 tumble = rotation(
      normalize(h.xyz - 0.5),
      loose * (3.0 + h.w * 9.0) + tumbling * seconds * (0.4 + h.y) * (1.0 - flight)
    );
    vec3 turned = tumble * position;
    vec3 offset = mix(mat3(oldPose) * turned * oldSize, mat3(newPose) * turned * newSize, progress);
    offset *= 1.0 + flight * (0.5 + h.z * h.z * 3.2);

    // What moves fast is drawn out into a streak, by leaving its back corners behind.
    vec3 trail = place - before;
    trail *= min(1.0, 1.6 / max(length(trail), 0.001)) * flight;
    offset -= trail * step(dot(offset, trail), 0.0);

    vec4 seen = viewMatrix * vec4(place + offset, 1.0);
    gl_Position = projectionMatrix * seen;

    vCorner = position * 2.0;
    vTurn = mat3(
      normalize(mat3(newPose) * tumble[0] + 0.0001),
      normalize(mat3(newPose) * tumble[1] + 0.0001),
      normalize(mat3(newPose) * tumble[2] + 0.0001)
    );
    vNormal = normal;
    vSurface = mix(mat3(oldPose) * oldNormal, mat3(newPose) * newNormal, progress) * (1.0 - loose);
    vPlace = place + offset;

    vec4 colour = mix(texelFetch(leaving.colours, cell, 0), texelFetch(coming.colours, cell, 0), progress);
    vec3 spectrum = 0.5 + 0.5 * cos(TAU * (h.x * 0.45 + seconds * 0.09 + place.x * 0.06 + vec3(0.0, 0.36, 0.62)));
    colour.rgb = mix(colour.rgb, spectrum * spectrum * spectrum, flight * 0.8);
    colour.a += mix(oldPulse, newPulse, progress) * 0.35 + wave * 1.2 + push * 0.3;
    // Text passes in front during a change, so the crowd behind it keeps its voice down.
    colour.rgb *= 1.0 - 0.5 * sin(change * 3.14159) * flight;
    vColour = colour;
  }
`;

export const fragment = /* glsl */ `
  varying vec3 vCorner;
  varying vec3 vNormal;
  varying mat3 vTurn;
  varying vec3 vSurface;
  varying vec3 vPlace;
  varying vec4 vColour;

  uniform vec3 pointer;

  const vec3 KEY = normalize(vec3(-0.5, 0.75, 0.8));
  const vec3 RIM = normalize(vec3(0.8, 0.25, -0.5));

  void main() {
    // Rounds the edges of a cube without needing more triangles.
    vec3 rounded = sign(vCorner) * pow(abs(vCorner), vec3(7.0));
    vec3 facet = normalize(vTurn * normalize(rounded + vNormal));
    vec3 normal = normalize(facet * 0.55 + vSurface);
    vec3 toEye = normalize(cameraPosition - vPlace);

    float key = max(dot(normal, KEY), 0.0);
    float rim = max(dot(normal, RIM), 0.0);
    float edge = pow(1.0 - max(dot(normal, toEye), 0.0), 3.0);
    float glint = pow(max(dot(facet, normalize(KEY + toEye)), 0.0), 40.0);
    vec3 light = vec3(0.30, 0.27, 0.46) + vec3(1.0, 0.92, 0.82) * key + vec3(0.35, 0.22, 0.8) * rim;
    vec3 lamp = vec3(pointer.xy, 1.6) - vPlace;
    light += 0.9 * pointer.z / (1.0 + dot(lamp, lamp) * 1.4);

    vec3 colour = vColour.rgb * (light + vColour.a) + (vec3(0.55, 0.45, 1.0) * edge * 0.3 + glint * 0.22) * min(1.0, dot(vColour.rgb, vec3(1.2)));
    float fog = smoothstep(-24.0, -4.0, vPlace.z);
    gl_FragColor = vec4(colour, 1.0) * fog;
    #include <colorspace_fragment>
  }
`;
