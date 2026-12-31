// What the tiles of a part look like: `colours` spread from `bottom` to `top`, how much light they give
// themselves (`glow`) and the share of them that is there (`density`).
export const COLOURS = {
  amber: '#ffb81f',
  coral: '#ff4a2e',
  pink: '#f0389a',
  violet: '#6f52ff',
  blue: '#2f7bff',
  mint: '#2fe6b8',
  white: '#f4f0ff',
  ink: '#33289c',
  gold: '#ffa51f',
};

export const fade = (colours, bottom, top, { glow = 0, density = 1 } = {}) => ({
  colours,
  bottom,
  top,
  glow,
  density,
});

export const plastic = (colour) => fade([colour], 0, 1);
export const metal = (colour) => fade([colour], 0, 1, { glow: 0.12 });
export const lamp = (colour) => fade([colour], 0, 1, { glow: 1 });
export const glass = (colour) => fade([colour], 0, 1, { density: 0.16 });
