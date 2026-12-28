// Puts the island together.
import { mergeParts } from './build.js';
import { SITES } from './land.js';
import { lampGlass, mood } from './materials.js';
import { addCharacter } from './character.js';
import { addGrass } from './grass.js';
import { addHall } from './hall.js';
import { addHorizon } from './horizon.js';
import { addHouse } from './house.js';
import { addLetters, letterObstacles } from './letters.js';
import { addOffice } from './office.js';
import { addPaddy } from './paddy.js';
import { addPlants, plantObstacles } from './plants.js';
import { addBoat, addFireflies, addLampPosts, addMailbox, addPlinth, addStringLights } from './props.js';
import { addSea } from './sea.js';
import { addTerrain } from './terrain.js';

const siteObstacles = Object.values(SITES)
  .filter((site) => site.solid)
  .map(({ x, z, solid, tall }) => ({ x, z, solid, crown: tall && { x, z, radius: solid + 1.2 } }));

/** What the walker cannot pass (`solid`) and what the camera should not enter (`crown`). */
export const obstacles = [...siteObstacles, ...plantObstacles, ...letterObstacles];

export function createIsland(scene, { grassBlades }) {
  addTerrain(scene);
  addSea(scene);
  addGrass(scene, grassBlades);
  addPlants(scene);
  addPaddy(scene);
  addOffice(scene);
  addHall(scene);
  addLetters(scene);
  addPlinth(scene);
  addMailbox(scene);
  addLampPosts(scene);
  addFireflies(scene);
  addStringLights(scene);
  const { skyScene } = addHorizon(scene);
  const houseGlass = addHouse(scene);
  mergeParts(scene);
  const boat = addBoat(scene);
  const character = addCharacter(scene);

  return {
    character,
    skyScene,
    /** `lamp` runs from 0, off, to 1, fully lit. */
    update(seconds, { lamp }) {
      mood.lamp.value = lamp;
      houseGlass.emissiveIntensity = lamp * 1.6;
      lampGlass.emissiveIntensity = lamp * 9;
      boat.sail(seconds);
    },
  };
}
