export const spatialOcclusionGLSL = `
varying float spatialZ;
uniform float spatialUnits;
uniform sampler2D photoDepth,photoBoatMask;
uniform float photoBoatZ;
uniform vec2 photoSize,inverseFit;
uniform float photoBias;
uniform bool depthIsRaw;
uniform vec3 holdouts[8];
`;

export function installSpatialOcclusion(shader, uniforms, units = 1) {
  Object.assign(shader.uniforms, uniforms);
  shader.uniforms.spatialUnits = { value: units };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float spatialZ;uniform float spatialUnits;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nspatialZ = -mvPosition.z * spatialUnits;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${spatialOcclusionGLSL}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nvec2 p = gl_FragCoord.xy / photoSize;float pd = texture2D(photoDepth, p).r;float z = depthIsRaw ? pd : 1. / max(.0001, pd * inverseFit.x + inverseFit.y);if(photoBoatZ > 0. && texture2D(photoBoatMask, p).a > .5)z = z > 0. ? min(z, photoBoatZ) : photoBoatZ;bool ignore = false;for(int i = 0; i < 8; i++){if(distance(vec2(p.x, 1. - p.y), holdouts[i].xy) < holdouts[i].z)ignore = true;}if(!ignore && z > 0. && spatialZ > z + photoBias)discard;`);
}

export function installSpatialActorCompositor(shader, uniforms, units = 1, actorFog, actorFogColor, skipFog = false) {
  installSpatialOcclusion(shader, uniforms, units);
  if (skipFog) return;
  shader.uniforms.actorFog = actorFog;
  shader.uniforms.actorFogColor = actorFogColor;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 actorFog;uniform vec3 actorFogColor;')
    .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>\nfloat inverseRelative = (1. / max(.01, spatialZ) - inverseFit.y) / max(.0001, inverseFit.x);float travel = clamp((1. - clamp(inverseRelative, 0., 1.) - actorFog.y) / max(.001, 1. - actorFog.y), 0., 1.);float amount = 1. - exp(-actorFog.x * pow(travel, actorFog.z));vec3 linearActor = mix(gl_FragColor.rgb / 12.92, pow((gl_FragColor.rgb + .055) / 1.055, vec3(2.4)), step(vec3(.04045), gl_FragColor.rgb));vec3 fogged = mix(linearActor, actorFogColor * actorFog.w, amount);gl_FragColor.rgb = mix(fogged * 12.92, 1.055 * pow(max(fogged, vec3(0.)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), fogged));`);
}

