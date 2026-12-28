// Walking around: keyboard, tap to walk, drag to look around.
import { obstacles } from './world/index.js';
import { ground, walk, SITES } from './world/land.js';

const SPEED = 4.2; // metres per second
const KEYS = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowRight: [1, 0],
};
const PLACES = ['instrument', 'office', 'hall', 'mailbox'];
const NEARBY = 2.1;

/** Shortest way round from one heading to another. */
const turnTowards = (from, to, amount) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

export function createControls(area, pick) {
  const walker = { x: 7.9, y: 0, z: 4.6, heading: 0.3, speed: 0 };
  const held = new Set();
  let destination;
  let yaw = 0.12;
  let drag;

  area.addEventListener('keydown', (event) => {
    // Only while the island itself has focus, so the page keeps its usual arrow-key scrolling.
    if (event.target !== area || !KEYS[event.code] || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    held.add(event.code);
    destination = undefined;
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => held.clear());

  area.addEventListener('pointerdown', (event) => {
    if (event.target === area) drag = { x: event.clientX, y: event.clientY, yaw, moved: false };
  });
  addEventListener('pointermove', (event) => {
    if (!drag) return;
    const across = event.clientX - drag.x;
    drag.moved ||= Math.hypot(across, event.clientY - drag.y) > 8;
    if (drag.moved) yaw = drag.yaw - across * 0.006;
  });
  addEventListener('pointercancel', () => {
    drag = undefined;
  });
  addEventListener('pointerup', (event) => {
    if (drag && !drag.moved) destination = pick(event.clientX, event.clientY, ground);
    drag = undefined;
  });

  function direction() {
    let x = 0;
    let z = 0;
    for (const code of held) {
      x += KEYS[code][0];
      z += KEYS[code][1];
    }
    if (x || z) {
      const length = Math.hypot(x, z);
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      return { x: (x * cos + z * sin) / length, z: (z * cos - x * sin) / length };
    }
    if (!destination) return undefined;
    const [dx, dz] = [destination.x - walker.x, destination.z - walker.z];
    const distance = Math.hypot(dx, dz);
    if (distance < 0.12) {
      destination = undefined;
      return undefined;
    }
    return { x: dx / distance, z: dz / distance };
  }

  return {
    walker,
    get yaw() {
      return yaw;
    },

    update(step) {
      const way = direction();
      let isMoving = false;
      if (way) {
        const next = walk(walker, way.x * SPEED * step, way.z * SPEED * step, obstacles);
        isMoving = Math.hypot(next.x - walker.x, next.z - walker.z) > SPEED * step * 0.15;
        Object.assign(walker, next);
        walker.heading = turnTowards(walker.heading, Math.atan2(way.x, way.z), Math.min(1, step * 12));
        if (!isMoving) destination = undefined; // blocked: stop instead of walking on the spot
      }
      walker.speed += ((isMoving ? 1 : 0) - walker.speed) * Math.min(1, step * 14);
      walker.y = ground(walker.x, walker.z);
    },

    /** The place the walker is standing at, if any. */
    place() {
      return PLACES.find((name) => {
        const site = SITES[name];
        return Math.hypot(site.x - walker.x, site.z - walker.z) < site.solid + NEARBY;
      });
    },
  };
}
