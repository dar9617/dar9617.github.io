# dar

Personal site and portfolio of Dian, software engineer: <https://dar9617.github.io>

![The opening of the site](img/share.jpg)

An ordinary page of text over one 3D scene: 36,864 tiles that form a living figure for every chapter and
project. Scroll on and they leave as a tornado, a tunnel, a galaxy, a supernova, a helix or an ocean, and land
as the next figure. The mouse stirs them, a click sends a shock wave through them.

## How it works

Plain HTML, CSS and JavaScript modules, served as they are by GitHub Pages. There is no build step and no
tracking.

- **The page comes first.** All content is in `index.html` and works without JavaScript or a GPU. A picture
  of the opening is shown until, or instead of, the 3D version.
- **Figures are moulds.** Each is a small class that models its subject in simple shapes and keeps them
  moving. The models are never drawn: `tiling.js` covers them with tiles on a neat grid and stores places,
  colours and normals in textures.
- **One draw call.** The vertex shader finds each tile's place in the figure that leaves and the one that
  comes, and sends it through a formation in between. Every frame, the CPU sends only where the shapes are.
- **Access:** Indonesian and English, full keyboard use, and no movement of its own when reduced motion is
  on.
- **Safety:** a strict content security policy. The only third party is Google Fonts.

| Path                   | What it does                                        |
| ---------------------- | --------------------------------------------------- |
| `index.html`           | All content, in both languages                      |
| `src/main.js`          | Scrolling, pointer and the frame loop               |
| `src/language.js`      | The language switch                                 |
| `src/page.js`          | Small pure functions behind both                    |
| `src/scene/stage.js`   | Camera, tiles and which figure they form            |
| `src/scene/shaders.js` | The formations, the movement and the light          |
| `src/scene/tiling.js`  | Covering a figure with tiles                        |
| `src/scene/figures/`   | One file for each figure, listed in `index.js`      |
| `vendor/three.js`      | The parts of three.js in use, bundled from `tools/` |

To add a figure, extend `Figure`, list it in `figures/index.js` and name it in a chapter's `data-figure`.

## Working on it

```sh
npm start      # http://localhost:4173
npm test       # Node's built-in test runner
npm run format # Prettier
```

three.js is distributed under the MIT licence, see [vendor/three.LICENSE](vendor/three.LICENSE).
