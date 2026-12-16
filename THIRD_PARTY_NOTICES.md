# PlayBanana3 attribution

Camera-ray reconstruction and depth-step triangle rejection in `src/reconstruction-geometry.js` are adapted from PlayBanana3 by Shikhar Mishra:
https://github.com/xikhar/playbanana3/blob/main/src/main.js#L264-L334
https://github.com/xikhar/playbanana3/blob/main/src/maps.js#L157-L173

Changes: grayscale relative inverse-depth conversion, full-resolution texture UVs, all-three-edge checks including diagonals, no normal-map dependency. Raw WebGL rendering uses the project's existing graphics foundation, not Three.js.

MIT License

Copyright (c) 2026 Shikhar Mishra

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


# Layered Reconstruction (experimental local integration)

Three.js 0.187.0 and its GLTFLoader are used under the MIT license:
https://github.com/mrdoob/three.js

The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

The Harbor GLB is a topology- and vertex-color-preserving packing of the completed Tierer PLY experiment. No reconstruction inference is included or rerun. Original source double positions are retained separately; rendering uses the same float32 GPU representation as Tierer/VisPy. PLY alpha is an opaque provenance label, not transparency.

The source experiment’s unresolved licensing caveats remain in force: EdgeConnect CC BY-NC 4.0 and pretrained model/data terms have not been cleared for commercial or public distribution. This is local experimental evaluation, not production or publication acceptance.


# Rain and surface impacts

The expanding damped radial wave-packet technique in `src/rain.js` is adapted from
**liquid-ripple**, Asim Rauf / Axistify:
https://github.com/AsimRauf/liquid-ripple/blob/main/src/shaders.ts

Adaptations: deterministic cell-local rain events instead of pointer/uniform-array
spawns; randomized lifetimes; perspective ellipses; analytic packet gradients
instead of three finite-difference height evaluations; exposure-weighted density;
inward-only surface masks and candidate-footprint validation; photographic
reflection deltas and paired low-amplitude highlights instead of a generated
pool gradient, caustics or replacement water rendering. No package/runtime
framework was imported. Approved water and fog shaders remain unchanged.

MIT License

Copyright (c) 2026 Axistify

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


Reference-only study (no implementation code borrowed):

- BitOpenCode/rain-puddle: repository available, GPL-3.0; deployment returned
  DEPLOYMENT_NOT_FOUND. Not selected because of copyleft integration implications
  and the larger React/Three.js/material/sound scene scope.
- Evan Wallace webgl-water and https://madebyevan.com/webgl-water/: repository and
  demo available; source files explicitly identify MIT, despite no repository
  root LICENSE recognized by GitHub. Hardware-WebGL demo and spawned ripples
  inspected. Float-texture height-field simulation, raytracing and caustics are
  unnecessary for photographic Harbor and were not copied.
- jeantimex/threejs-water: available repository and working demo; root LICENSE
  states MIT, original Evan Wallace (2011), modified Yong Su (2026). Inspected
  but not imported; this is a fuller engine-based simulation, not a simpler
  photographic integration.
- codrops/RainEffect: repository available; README permits personal/commercial
  integration under Codrops terms, with no as-is redistribution/resale. Hosted
  demonstration did not finish loading within the bounded inspection. Primarily
  lens/window droplets and texture refraction, not scene-depth rainfall.
- AsimRauf/liquid-ripple: repository and working Axistify demo inspected; MIT,
  Copyright (c) 2026 Axistify. Selected packet propagation technique above.

Reference availability checked 2026-12-11. Reference snapshots and inspections
are under `evidence/rain/references`; downloaded study sources under
`references/rain` are not imported by the application.


# Spatial rain refinement

Perspective billboard size attenuation in `src/rain-particles.js` follows the
small GPU point-size technique demonstrated by Three.js ShaderLib points:
https://github.com/mrdoob/three.js/blob/master/src/renderers/shaders/ShaderLib/points.glsl.js
https://threejs.org/examples/webgl_points_sprites.html

The MIT notice for Three.js is already included above. Source and working
hardware-WebGL sprite demonstration were inspected. No Three.js particle
renderer, example textures, snowflake artwork, weather framework or GPGPU
simulation was imported. Adaptations are elongated camera-depth billboards,
continuous near/far density/contrast/speed scaling, scene-depth fragment
occlusion and fog attenuation in the existing raw-WebGL context.

The existing MIT liquid-ripple packet adaptation was retained and refined with
48 harbor / 32 puddle exposure-weighted surface-local events, normalized-age
propagation, stronger paired crest/trough normals and independent size, density,
strength, speed and lifetime parameters. Surface identity clipping and guarded
photographic reflection sampling remain separate from event behavior.

Solid spatter uses independent short-lived billboard droplets, outward motion
and impact flashes, exposure-weighted eligible-surface sampling, cycle-resampled
centers and conservative depth/mask clipping. No external splash code or assets
were copied; no physical fluid/collision simulation was introduced. Study
sources and the particle demonstration screenshot are under
`references/rain/refinement` and `evidence/rain/refinement`.


# Environmental life · source review (2026-12-12)

All five requested repositories were inspected, including source implementations,
root licenses and package manifests where present. Snapshots are under
`evidence/environmental-life/references/`. No particle framework or additional
rendering-engine dependency was installed.

- **Steerkit 0.4.0**, Thibaut Lefrançois: engine-independent, allocation-conscious
  typed steering, seeded wander state and behavior tests. The Three.js peer is
  optional. `src/environmental-life.js` specializes its Reynolds heading-relative
  wander technique to photograph-aspect-correct 2D movement, retaining square-root
  timestep jitter and desired-velocity steering. No binary assets, Nintendo
  artwork, sound files or engine adapters were adopted. GitHub classifies the
  root license as Other because its MIT source license has an explicit binary
  asset exclusion; the source terms are reproduced below.
- **Curl Particles**, Bobby Roe: MIT demonstration, Three.js-based visual shell.
  Adopted its scalar-potential central-difference curl technique, credited there
  to Keith Peters, and its dependency-free Perlin/simplex noise source.
  `src/vendor/curl-noise.js` retains original attribution and substitutes only
  the small numeric range helper. No Three.js demo/particle code was imported.
  The underlying Gustavson/Eastman/Gentle noise explicitly states public domain.
- **Fluid Particles**, PSCactux: MIT, raw WebGL2/float-texture GPGPU simulation,
  TypeScript/Vite and lil-gui. Its gradient-noise curl shader and reusable GPU
  state are good references, but require WebGL2 conventions rather than this
  application's existing WebGL1 billboard pipeline. Studied, not copied.
- **Three.quarks 0.18.0**, Alchemist0823: MIT; typed modular particle behaviors,
  quarks.core dependency and mandatory Three.js peer. Soft depth-particle
  shaders were inspected. A full engine integration is disproportionate and
  its metric depth linearization does not match the relative photographic map.
  Studied, not copied.
- **Three Nebula 13.3.0**, CreativeLifeForm contributors: MIT; reusable emitter,
  particle-pool, behavior and seeded curl-noise architecture. Its Three.js
  rendering and general-purpose behavior machinery exceed this milestone.
  Studied, not copied.

Movement and raw-WebGL billboards remain separate. Existing rain shader binding
and billboard patterns are reused. No new generated sprites are required.

## Steerkit source license

MIT License

Copyright (c) 2026 Thibaut Lefrançois

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

This license covers the source code only. It does not cover, and no license is
granted for, the binary assets referenced but not included in this repository
(3D models and sound files) — see ASSETS.md. Nintendo trademarks, character
designs and other intellectual property referenced by this project remain the
property of their respective owners.


## Curl Particles license

MIT License

Copyright (c) 2024 Bobby Roe

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

# 06A photographic spatial environment

## Runtime navigation

`@recast-navigation/core`, `@recast-navigation/generators` and
`@recast-navigation/wasm` are pinned to **0.44.0**, MIT, Isaac Mason.
Repository: https://github.com/isaac-mason/recast-navigation-js
The core module is copied byte-for-byte to `src/vendor/recast-core.js` solely
because the existing static server maps `.js` to JavaScript MIME. The embedded
WASM compatibility module is loaded from the pinned project dependency.
Underlying Recast/Detour: https://github.com/recastnavigation/recastnavigation,
Zlib. Full preserved notices are in `references/spatial-licenses/`.
Three.js **0.187.0**, MIT, remains the existing graphics dependency. No visible
photographic reconstruction is added; Three.js renders only the actor and its
support-constrained contact shadow into the existing compositor.

The MIT License

Copyright © 2025 Isaac Mason

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.


## Automatic camera calibration

GeoCalib inference package **1.0**, reviewed source revision
`1dedb29f94fc11b896c5f572005978aeebccd67f`, Apache-2.0.
https://github.com/cvg/GeoCalib
Attribution: Alexander Veicht, Paul-Edouard Sarlin and Philipp Lindenberger,
*GeoCalib: Learning Single-image Calibration for Any Camera* (ECCV 2024).
The executed checkout is the revision above, not the older `v1.0` source tag.
The checkpoint release is `v1.0`.

Checkpoint: `geocalib-pinhole.tar`, **CC BY 4.0**.
https://github.com/cvg/GeoCalib/releases/download/v1.0/geocalib-pinhole.tar
SHA-256:
`86d6aeacd8bbd974c59ce39f61854e00d36911c732ad89be471476fd708722ac`.
Original authors retain their rights. Calibration outputs are derived from this
model. Local changes: reviewed numerical inference entry point, safe
`torch.load(..., weights_only=True)`, extracted camera/gravity/uncertainty data,
and a photographic alignment overlay. Full Apache-2.0 and CC BY 4.0 texts are
preserved in `references/spatial-licenses/geocalib-*.txt`.

Offline dependencies: NumPy **2.5.5**, SciPy **1.18.1**, Pillow **13.0.0**;
calibration additionally uses Torch **2.15.0**, Torchvision **0.29.2**,
OpenCV Python **5.1.0.95**, Kornia **0.9.2** and Matplotlib **3.11.2**.
Principal licenses are BSD-3-Clause (NumPy/SciPy/Torch/Torchvision), MIT-CMU
(Pillow), Apache-2.0 (OpenCV/Kornia), and the Matplotlib/PSF-compatible license.
Distributed wheels include additional permissive notices. Exact installed
license expressions are recorded in `evidence/spatial/python-provenance.json`;
full direct dependency license files are preserved under
`references/spatial-licenses/python/`. Exact complete environments are recorded
in `tools/calibration-lock.txt` and `tools/spatial-preparation-lock.txt`.
These Python packages and model weights are offline only, not browser assets.

Browser validation uses project-local Playwright
**1.66.0-alpha-2026-12-04**, Apache-2.0, dev dependency only.
https://github.com/microsoft/playwright
Its full license is retained in `references/spatial-licenses/`.

## Assets and non-selected references

The original user-supplied Harbor photography/depth/material maps are reused
without modification. Their original generation/licensing provenance is not
invented by this milestone. Source hashes are retained in the scene manifest.
New support/depth/navigation/holdout outputs are local numerical derivatives.
No depth-estimation checkpoint, SAM checkpoint, Open3D runtime, Silhouette
source, Image-to-Mesh source, MoGe-2, Depth Pro, Niantic Footprints or
noncommercial Depth Anything weights are incorporated into 06A.
The listed references were reviewed for suitability/licensing, not blindly
installed or copied into the runtime.

# 06B.1 Character Lab · 2026-12-12

The shared character system uses **three-procedural-locomotion 0.11.1**, MIT,
Copyright (c) 2026 Pablo Mesquida, tag commit
`03e7c430c670c887c2910800521d2879ece32617`. Source is unchanged; the built
local tarball is pinned in package.json/package-lock.json. Only this runtime
dependency was added; it uses the project's existing **Three.js 0.187.0**, MIT,
Copyright © 2010–2026 three.js authors.

**Microsoft Rocketbox** models and original texture artwork, MIT,
Copyright (c) 2020 Microsoft, upstream commit
`0943055db6ec570bcef9f2c8b41c9e5467c808f9`, are used through the
**rocketbox-threejs v0.1.2** mid-detail GLB conversion, MIT,
Copyright (c) 2026 bassem chagra. Selected: Male_Adult_04, Male_Adult_01,
Female_Adult_03. All downloaded files match their published SHA-256 hashes.
The conversion uses WebP maps and meshopt-compressed geometry; no textures
were generated or modified locally. No baked animation clips are used.

Three's bundled **meshoptimizer 1.1 decoder** (embedded WASM) is MIT,
Copyright (c) 2016–2026 Arseny Kapoulkine. No extra decoder dependency/server.
Full MIT copyright and permission notices accompany the publicly served assets
in `public/characters/licenses/`; `public/characters/CREDITS.md` identifies
all sources. Retain notices when copying/distributing the character demo.
These MIT terms permit free public and commercial demonstration, modification
and redistribution. No noncommercial-only, share-alike or royalty condition.
No Microsoft endorsement is implied. Original Rocketbox and locomotion research
citations are requested, not additional restrictions in their MIT licenses.

Build used temporary **TypeScript 6.0.2** (Apache-2.0) and
**@types/three 0.186.0** (MIT). Both and their build-only transitive dependencies
were removed after packaging, so clean installs do not retain compiler/physics/
helper packages. Existing **Playwright / playwright-core
1.66.0-alpha-2026-12-04**, Apache-2.0, remain test-only. Existing Recast packages
remain as previously inventoried and are not Character Lab runtime imports.

Detailed asset hashes, skeleton compatibility, defaults, reuse/adaptations,
validation, limitations and the deferred Harbor contract are in
`CHARACTER_REPORT.md`. No CMU dataset, Mixamo asset, generated texture,
paid resource or generated video was incorporated. Character licensing does
not resolve the pre-existing Harbor photography/reconstruction caveats.
