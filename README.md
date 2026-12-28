# dar

Personal site of Dian: a small island, modelled and textured entirely in code.
<https://dar9617.github.io>

![The island at night](img/share.jpg)

Scrolling moves the camera from chapter to chapter. In the last one you can walk around the island and
turn the clock; otherwise the sky follows the time in Jakarta.

## How it works

Plain HTML, CSS and JavaScript modules, served as they are by GitHub Pages. There is no build step and no
tracking.

- **Rendering:** three.js on WebGPU, falling back to WebGL2, and to a picture when there is no GPU.
- **Models:** built from curves and lathes in `src/world` and `src/instrument`. No downloaded assets.
- **Textures:** noise and masonry reliefs generated at start-up and projected from three sides, so every
  surface has grain without UV mapping.
- **Speed:** static parts are merged by material, all textured surfaces share one shader, the lamps are
  baked into a single light map, and sharpness adapts when a device cannot keep up.
- **Access:** Indonesian and English, keyboard and touch, and no camera drift when reduced motion is on.
- **Safety:** a strict content security policy. The only third party is Google Fonts.

| Path              | What it does                                        |
| ----------------- | --------------------------------------------------- |
| `src/main.js`     | Language, clock, scrolling and the frame loop       |
| `src/stage.js`    | Renderer, light, camera shots and colour grading    |
| `src/controls.js` | Walking by keyboard, mouse or touch                 |
| `src/sky.js`      | Colours of the day, by hour                         |
| `src/world/`      | The island: ground, sea, sky, plants and buildings  |
| `src/instrument/` | The oscilloscope that comes apart                   |
| `vendor/three.js` | The parts of three.js in use, bundled from `tools/` |

## Working on it

```sh
npm start      # http://localhost:4173
npm test       # Node's built-in test runner
npm run format # Prettier
```

three.js is distributed under the MIT licence, see [vendor/three.LICENSE](vendor/three.LICENSE).
