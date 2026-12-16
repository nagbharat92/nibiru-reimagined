# NiBiRu — Fan Art

An unofficial, independent creative technology experiment inspired by **NiBiRu: Age of Secrets (2005)**.

Point-and-click adventures invite you to linger in a place. This project starts with that feeling: what if a static adventure-game environment could become a living photograph? Image-generated reinterpretations and real-time rendering let us explore that question without building a complete 3D world.

**[Open the interactive demo →](https://nagbharat92.github.io/nibiru-reimagined/)**

![The actual NiBiRu harbor experience at golden hour](docs/harbor.jpg)

## A living harbor

The photograph stays at the center. A separated boat rocks on animated water; the same scene shifts between Overcast, Sunny, Golden Hour and Night. At night, you can change window occupancy, lamps, glow and the small movements around the lights.

- **Photographic layers:** registered background, boat, depth, surface masks and lighting plates.
- **Water and motion:** independent controls for water animation and the boat’s movement.
- **Weather:** rain, surface impacts, ripples and wetness; a snowy environment with animated snowfall. Available in Overcast and Night.
- **Character navigation:** three Rocketbox avatars, procedural walking, prepared walkable surfaces, foreground occlusion and contact shadows. Use **Explore** to choose a character and click a reachable point.
- **Technical breakdowns:** compare the composition with its photographic, lighting, weather, depth, navigation and occlusion layers.

The **[Made With credits](https://nagbharat92.github.io/nibiru-reimagined/#made-with)** explain what runs in the browser, what was prepared offline and what was only researched.

## Built with

Native JavaScript modules, HTML and CSS; WebGL shaders for photographic composition; Canvas for diagnostics; and the Web Animations API for interface motion. **Three.js 0.187.0** renders characters and spatial feedback, **Recast Navigation JS 0.44.0** queries prepared navigation meshes, and **Three Procedural Locomotion 0.11.1** supplies the gait and inverse kinematics. Character geometry uses Three.js’s bundled meshoptimizer decoder.

Offline asset tools use Python, NumPy, SciPy and Pillow. GeoCalib informed the saved camera calibration; its model does not run in the browser. The typefaces are Archivo Black and Caveat.

## Run locally

Requires **Node.js 22 or newer** and npm. Exact existing dependency packages are pinned as local tarballs because the original environment used a package mirror and a Playwright prerelease not available on the public registry. Their license and notice files are retained inside the packages. No dependency versions were changed.

All assets needed for the finished experience are included; no model inference, API key or asset generation is required.

```sh
npm ci --ignore-scripts --registry=https://registry.npmjs.org
npm run dev
```

- Finished demo: <http://127.0.0.1:5196/public-ui.html>
- Existing developer lab: <http://127.0.0.1:5196/>
- Character lab: <http://127.0.0.1:5196/character-lab.html>

The shared source, tests and preparation tools are retained. Historical reconstruction output, model weights, reference checkouts and editable texture masters are deliberately not included. Tools that depend on those local research files need their original preparation environment; they are not required to run or build the demo.

```sh
npm run check
npm run build
npm run preview
```

The production preview is <http://127.0.0.1:5197/nibiru-reimagined/>. `npm run verify:publication` checks this preview with Playwright; it uses `BROWSER_EXECUTABLE` if provided, otherwise Playwright’s installed Chromium. Install that browser with `npx playwright install chromium` if needed.

GitHub Actions builds and deploys `main` to GitHub Pages. The small Node build copies runtime assets and relocates resource URLs under `/nibiru-reimagined/` in the generated files only. It does not change the local URLs. The published entry point is the finished demo, not a lab page.

## Research and credits

These informed the exploration; they are not all runtime dependencies:

- [GeoCalib](https://github.com/cvg/GeoCalib): single-image camera calibration.
- [PlayBanana3](https://github.com/xikhar/playbanana3): camera-ray reconstruction and depth-discontinuity rejection in an earlier diagnostic renderer.
- [3D Photo Inpainting](https://github.com/vt-vl-lab/3d-photo-inpainting) and [Tierer](https://github.com/takeimo/Tierer): earlier layered-depth experiments, not the public photographic rendering path.
- [liquid-ripple](https://github.com/AsimRauf/liquid-ripple): the adapted radial wave-packet technique behind rain impacts.
- [Steerkit](https://github.com/thibautlfr/steerkit), [Curl Particles](https://github.com/bobbyroe/curl-particles) and [noisejs](https://github.com/josephg/noisejs): adapted steering and curl-noise techniques for environmental life.
- [The Rocketbox Library](https://doi.org/10.3389/frvir.2020.561558): research behind the character library.

See [third-party notices](THIRD_PARTY_NOTICES.md), [character credits](public/characters/CREDITS.md), [character/runtime licenses](public/characters/licenses/), [calibration and navigation notices](references/spatial-licenses/), and the bundled font licenses for full attribution. Creative direction and development by **Bharat Nag**, with AI-assisted research and implementation.

## Rights and provenance

**This repository does not apply a permissive license to the project as a whole.** Third-party code, fonts and character assets retain their respective licenses and required notices. Those licenses do not cover the NiBiRu-derived imagery or establish a right to reuse the complete experience.

The original game’s current rights ownership and the per-file provenance and permissions of the supplied photographic/generated imagery and masks have not been fully established. They remain unresolved. Earlier Tierer/EdgeConnect reconstruction outputs have additional component/model concerns and are excluded from both this repository and the deployed artifact. Attribution and public availability are not grants of copyright permission.

This is **unofficial fan art**, not a remake or an official release. It is independent of and is not affiliated with, sponsored by or endorsed by the original game’s creators, publishers or rights holders, Microsoft, or the other projects credited here. NiBiRu: Age of Secrets and its original artwork, characters, trademarks and other intellectual property belong to their respective rights holders.
