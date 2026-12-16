import * as THREE from 'three';
// Ground receivers cannot project a shadow onto an opaque photographic object.
// Depth alone is ambiguous at a pole's ground anchor; use the same authored
// object ownership raster as spatial occlusion, without clipping ordinary ground.
export function syncGroundReceiver(spatial){
 const owner=spatial.occluders,revision=owner?.revision??0;
 let cache=spatial.groundReceiver;
 if(!cache){const texture=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat);texture.flipY=false;texture.minFilter=texture.magFilter=THREE.NearestFilter;texture.needsUpdate=true;cache=spatial.groundReceiver={texture,revision:-1};}
 if(cache.revision===revision)return cache.texture;
 if(owner?.owner){const data=new Uint8Array(owner.width*owner.height*4);for(let i=0;i<owner.owner.length;i++){data[i*4]=owner.owner[i]?255:0;data[i*4+3]=255;}cache.texture.image={data,width:owner.width,height:owner.height};cache.texture.needsUpdate=true;}
 cache.revision=revision;return cache.texture;
}
export function installGroundReceiver(spatial,material,units){
 spatial.applyOcclusion(material,units);const base=material.onBeforeCompile;
 material.onBeforeCompile=shader=>{base(shader);shader.uniforms.groundReceiverOwner={value:syncGroundReceiver(spatial)};shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D groundReceiverOwner;').replace(/void main\(\)\s*\{/,`void main() {\nif(texture2D(groundReceiverOwner,vec2(gl_FragCoord.x/photoSize.x,1.-gl_FragCoord.y/photoSize.y)).r>.5)discard;`);};
 material.customProgramCacheKey=()=>`photographic-ground-receiver-v1:${units}`;material.needsUpdate=true;
}
// The public diagnostic uses the identical registered ownership raster as the
// shadow receiver, at pixel centers. This affects presentation, not navigation.
export function clipGroundDiagnostic(ctx,spatial,w,h){
 const o=spatial.occluders;if(!o?.owner)return;
 let cache=spatial.groundDiagnosticHoldout;
 if(!cache||cache.w!==w||cache.h!==h||cache.revision!==o.revision){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const x=canvas.getContext('2d'),image=x.createImageData(w,h);for(let y=0;y<h;y++){const sy=Math.min(o.height-1,Math.floor((y+.5)/h*o.height));for(let u=0;u<w;u++){const sx=Math.min(o.width-1,Math.floor((u+.5)/w*o.width));if(o.owner[sy*o.width+sx])image.data[(y*w+u)*4+3]=255;}}x.putImageData(image,0,0);cache=spatial.groundDiagnosticHoldout={canvas,w,h,revision:o.revision};}
 ctx.save();ctx.globalCompositeOperation='destination-out';ctx.drawImage(cache.canvas,0,0);ctx.restore();
}
