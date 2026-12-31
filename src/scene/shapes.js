// Shapes shared by several figures.
import * as THREE from '../../vendor/three.js';

export const box = (width, height, depth, radius = 0.06) =>
  new THREE.RoundedBoxGeometry(width, height, depth, 5, radius);

export const ball = (radius) => new THREE.SphereGeometry(radius, 40, 28);

export const rod = (radius, length) => new THREE.CapsuleGeometry(radius, length, 8, 28);

export const disc = (radius, height, radiusBelow = radius) =>
  new THREE.CylinderGeometry(radius, radiusBelow, height, 64);

export const ring = (radius, thickness, arc = Math.PI * 2) =>
  new THREE.TorusGeometry(radius, thickness, 20, 72, arc);

/** Turns a flat outline into a cushion with soft edges, centred in depth. */
export function cushion(outline, depth, softness) {
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth,
    bevelThickness: softness,
    bevelSize: softness * 0.8,
    bevelSegments: 8,
    curveSegments: 40,
  });
  return geometry.translate(0, 0, -depth / 2);
}

/** The outline of a rounded rectangle around the origin. */
export function roundedOutline(width, height, radius) {
  const [x, y] = [width / 2 - radius, height / 2 - radius];
  const outline = new THREE.Shape();
  outline.absarc(x, y, radius, 0, Math.PI / 2);
  outline.absarc(-x, y, radius, Math.PI / 2, Math.PI);
  outline.absarc(-x, -y, radius, Math.PI, Math.PI * 1.5);
  outline.absarc(x, -y, radius, Math.PI * 1.5, Math.PI * 2);
  outline.closePath();
  return outline;
}
