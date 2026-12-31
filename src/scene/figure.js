// A figure is a mould: a model that is never drawn itself, but tells the tiles where to go. Its parts
// keep moving, and carry their tiles along.
import * as THREE from '../../vendor/three.js';

export const mesh = (geometry, paint) => new THREE.Mesh(geometry, paint);

/** Many copies of one shape. `paint` may be a list, used in turn. */
export class Copies extends THREE.Object3D {
  constructor(geometry, paint, count) {
    super();
    this.geometry = geometry;
    this.paints = [paint].flat();
    this.poses = Array.from({ length: count }, () => new THREE.Matrix4());
  }

  /** `place(dummy, index)` poses each copy. */
  arrange(place) {
    const dummy = new THREE.Object3D();
    this.poses.forEach((pose, index) => {
      place(dummy, index);
      dummy.updateMatrix();
      pose.copy(dummy.matrix);
    });
  }
}

export class Figure {
  root = new THREE.Group();

  /** The part sits in a holder of its own, so a figure is free to animate the part itself. */
  add(part, { at = [0, 0, 0], turn = [0, 0, 0] } = {}) {
    const holder = new THREE.Group();
    holder.position.set(...at);
    holder.rotation.set(...turn);
    holder.add(part);
    this.root.add(holder);
    return part;
  }

  /** Figures with a life of their own override this. */
  animate() {}

  /** Every shape in the figure with its paint, in the order in which `poses` places them. */
  shapes() {
    const found = [];
    this.root.traverse((part) => {
      if (part.isMesh) found.push({ geometry: part.geometry, paint: part.material });
      part.poses?.forEach((_, index) =>
        found.push({ geometry: part.geometry, paint: part.paints[index % part.paints.length] }),
      );
    });
    return found;
  }

  /** Writes where every shape is now, as one matrix after the other. */
  poses(target) {
    const matrix = new THREE.Matrix4();
    let offset = 0;
    this.root.updateMatrixWorld(true);
    this.root.traverse((part) => {
      const poses = part.isMesh ? [null] : (part.poses ?? []);
      for (const pose of poses) {
        matrix.copy(part.matrixWorld);
        if (pose) matrix.multiply(pose);
        matrix.toArray(target, offset);
        offset += 16;
      }
    });
  }
}
