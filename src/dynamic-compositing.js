import * as THREE from 'three';
/** Four horizontal panels in the existing sampler: opaque color, transparent
 * color, opaque depth/coverage, transparent depth/coverage. Transparent depth is
 * alpha-weighted, never allowed to replace the opaque surface beneath it. */
export const dynamicDepthGLSL=`
uniform sampler2D spatialActor;uniform float spatialActive,spatialAtlas;
vec4 dynamicLayer(vec2 p,float panel){if(spatialActive<.5||spatialAtlas<.5)return vec4(0.);return texture2D(spatialActor,vec2((panel+clamp(p.x,0.00001,.99999))*.25,p.y));}
vec4 dynamicOpaqueColor(vec2 p){return dynamicLayer(p,0.);}
vec4 dynamicTransparentColor(vec2 p){return dynamicLayer(p,1.);}
vec4 dynamicOpaqueDepth(vec2 p){return dynamicLayer(p,2.);}
vec4 dynamicTransparentDepth(vec2 p){return dynamicLayer(p,3.);}
vec4 dynamicColor(vec2 p){vec4 o=dynamicOpaqueColor(p),t=dynamicTransparentColor(p);float a=t.a+o.a*(1.-t.a);return vec4((t.rgb*t.a+o.rgb*o.a*(1.-t.a))/max(a,.00001),a);}
vec4 dynamicDepth(vec2 p){vec4 o=dynamicOpaqueDepth(p),t=dynamicTransparentDepth(p);float a=t.a+o.a*(1.-t.a);return vec4((t.r*t.a+o.r*o.a*(1.-t.a))/max(a,.00001),0.,0.,a);}
float dynamicVisibility(vec2 p,float inverseDepth,float feather){vec4 o=dynamicOpaqueDepth(p),t=dynamicTransparentDepth(p);return (1.-o.a*(1.-smoothstep(-feather,feather,inverseDepth-o.r)))*(1.-t.a*(1.-smoothstep(-feather,feather,inverseDepth-t.r)));}
`;
export class DynamicCompositing{
 constructor(x){this.x=x;this.canvas=document.createElement('canvas');this.context=this.canvas.getContext('2d');this.materials=new WeakMap();this.owned=[];this.revision=0;}
 material(source,units){let m=this.materials.get(source);if(!m){const transparent=!!source.transparent;m=new THREE.MeshBasicMaterial({map:source.map,alphaMap:source.alphaMap,alphaTest:source.alphaTest||0,side:source.side,depthWrite:!transparent,depthTest:true,transparent,toneMapped:false,premultipliedAlpha:false});this.x.applyOcclusion(m,units);const base=m.onBeforeCompile;m.onBeforeCompile=shader=>{base(shader);shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`float inverseRelative=clamp((1./max(.01,spatialZ)-inverseFit.y)/max(.0001,inverseFit.x),0.,1.);gl_FragColor=vec4(inverseRelative,0.,0.,${transparent?'diffuseColor.a':'1.'});`).replace('#include <colorspace_fragment>','');};m.customProgramCacheKey=()=> 'dynamic-layer-depth-v2:'+units;this.materials.set(source,m);this.owned.push(m);}m.map=source.map;m.alphaMap=source.alphaMap;m.opacity=source.opacity;return m;}
 capture(w,h){const x=this.x,r=x.three,c=x.character,entries=[[x.scene,x.camera,x.actor,1],...(c?.active?[[c.scene,c.camera,c.system.model,c.u]]:[])],allowed=new Set(),meshes=[];
 for(const [, ,root,units] of entries)root.traverse(o=>{allowed.add(o);if(o.isMesh)meshes.push({o,source:o.material,units});});
 const other=[];for(const [scene] of entries)scene.traverse(o=>{if((o.isMesh||o.isLine||o.isPoints)&&!allowed.has(o)&&o.visible)other.push(o);});
 this.hasTransparent=meshes.some(({o,source})=>o.visible&&[].concat(source).some(m=>m.visible&&m.transparent));
 const clear=r.autoClear,shadow=r.shadowMap.enabled,shadowUpdate=r.shadowMap.autoUpdate,visibility=new Map();for(const {source} of meshes)for(const m of [].concat(source))visibility.set(m,m.visible);
 const set=(kind,depth)=>{for(const {o,source,units} of meshes){const mapped=[].concat(source).map(m=>{const d=depth?this.material(m,units):m;d.visible=visibility.get(m)&&(+!!m.transparent===kind);return d;});o.material=Array.isArray(source)?mapped:mapped[0];}};
 const render=()=>{r.autoClear=true;r.render(x.scene,x.camera);if(c?.active){r.autoClear=false;r.clearDepth();r.render(c.scene,c.camera);}};
 if(this.canvas.width!==w*4||this.canvas.height!==h){this.canvas.width=w*4;this.canvas.height=h;}this.context.clearRect(0,0,w*4,h);
 const copy=panel=>this.context.drawImage(r.domElement,panel*w,0,w,h);
 try{
  // Opaque-only scenes keep the original two-render path and bloom cache.
  if(!this.hasTransparent){for(const o of other)o.visible=false;r.shadowMap.enabled=false;set(0,true);render();copy(2);const key=[w,h,...x.actor.position.toArray(),...x.actor.scale.toArray(),...x.actor.quaternion.toArray(),...x.camera.projectionMatrix.elements,...x.camera.matrixWorld.elements,x.occluders?.revision,x.movingOcclusion?.key,x.s.spatialOcclusionBias,x.s.spatialOcclusionExclusions,...x.actorMaterial.color.toArray()].join(':');if(c?.active||key!==this.opaqueSignature){this.opaqueSignature=key;this.revision++;}return;}
  // Cache shadows from the complete, unchanged materials before separating
  // layers. Layer filtering must not change illumination or shadow casters.
  render();r.shadowMap.autoUpdate=false;
  // Original lighting and contact shadows, with only transparent actor surfaces hidden.
  set(0,false);render();copy(0);
  for(const o of other)o.visible=false;
  r.shadowMap.enabled=false;set(0,true);render();copy(2);
  // Seed each camera's opaque depth, clear color only, then blend transparent
  // surfaces in their original sorted order. They test depth but never write it.
  const transparentPass=depth=>{r.autoClear=false;for(const [scene,camera,root] of entries){if(!root.visible)continue;set(0,true);r.clear();r.render(scene,camera);r.clear(true,false,false);set(1,depth);r.render(scene,camera);} };
  transparentPass(true);copy(3);
  r.shadowMap.enabled=shadow;transparentPass(false);copy(1);
  this.revision++;
 }finally{for(const {o,source} of meshes)o.material=source;for(const [m,v] of visibility)m.visible=v;for(const o of other)o.visible=true;r.shadowMap.enabled=shadow;r.shadowMap.autoUpdate=shadowUpdate;r.autoClear=clear;}
 }
 color(){if(!this.hasTransparent){const r=this.x.three;this.context.drawImage(r.domElement,0,0,r.domElement.width,r.domElement.height);}return this.canvas;}
 dispose(){for(const m of this.owned)m.dispose();}
}
