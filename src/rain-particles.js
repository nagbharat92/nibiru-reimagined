import {precipitationLightingGLSL} from './precipitation-lighting.js';
import {dynamicDepthGLSL} from './dynamic-compositing.js';
import {affinePoint,affineGL,invertAffine} from './rigid-motion.js';
import {fogGLSL} from './atmosphere.js';
import {lightingGLSL,lightingUniforms} from './lighting.js';
import {environmentGLSL,environmentalUniforms} from './environment-lighting.js';
// Lightweight GPU billboards: perspective size attenuation follows Three.js
// points ShaderLib (MIT). No rendering engine or particle framework imported.
export function particleDepth(z){return Math.min(1.35,1.5/(z+.35));}
export function seeded(n){const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);}
function pixels(image){const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const x=c.getContext('2d');x.drawImage(image,0,0);return x.getImageData(0,0,c.width,c.height).data;}
export class SurfaceSampler{
 constructor(mask,exposure,w,h,minFade=0){this.width=w;this.height=h;this.indices=[];this.cdf=[];let sum=0;for(let i=0;i<w*h;i++){if(mask[i*4]<250||mask[i*4+1]<=minFade||exposure[i*4]<4)continue;sum+=exposure[i*4]/255;this.indices.push(i);this.cdf.push(sum);}this.total=sum;}
 at(value){if(!this.total)return null;const target=value*this.total;let lo=0,hi=this.cdf.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(this.cdf[mid]<target)lo=mid+1;else hi=mid;}const i=this.indices[lo];return[(i%this.width+.5)/this.width,1-(Math.floor(i/this.width)+.5)/this.height,i];}
}
const vs=`precision highp float;
attribute vec4 data;attribute vec3 corner;uniform vec4 boatBasis;
uniform vec2 texel,wind,windTravel;uniform float time,fallTime,intensity,lengthScale,kind,spatterDensity,spatterSize,spatterStrength,spatterEnabled,boatSpatterDensity,boatSpatterSize,boatSpatterStrength,boatSpatterEnabled;
varying vec2 shape;varying float inverseDepth,opacity,particleKind,boatParticle,splashBranch;
void main(){
 vec2 p;vec2 size;float angle=0.;shape=corner.xy;particleKind=kind;opacity=0.;boatParticle=step(3.5,corner.z);splashBranch=mod(corner.z,4.);
 if(kind<.5){
  float z=.5+pow(data.z,.65)*4.5;inverseDepth=min(1.35,1.5/(z+.35));
  // All particles carry a continuous camera depth. Density is lower near
  // the viewer; distant particles are numerous, fine and slower.
  float far=clamp((z-.5)/4.5,0.,1.);
  float density=min(.98,intensity*.14)*mix(.22,1.,far);
  float speed=max(.025,(.75*mix(.72,1.35,data.w))/z);
  p=vec2(fract(data.x+windTravel.x*.07/z)*1.2-.1,1.12-fract(data.y+fallTime*speed+windTravel.y*.055/z)*1.24);
  size=vec2(clamp(1.35/pow(z,.8),.32,2.4),clamp(32./pow(z,1.35),2.,78.)*lengthScale*mix(.7,1.3,data.w));
  angle=-wind.x*.12;
  opacity=(data.w<density?1.:0.)*mix(.52,.11,far)*mix(.7,1.15,data.y);
 }else{
  inverseDepth=data.z;float seed=data.w,life=mix(.26,.48,seed),age=fract(time/life+seed*19.);
  float perspective=clamp(inverseDepth,.13,1.);
  float localSize=mix(spatterSize,boatSpatterSize,boatParticle);float localDensity=mix(spatterDensity,boatSpatterDensity,boatParticle),localStrength=mix(spatterStrength,boatSpatterStrength,boatParticle),localEnabled=mix(spatterEnabled,boatSpatterEnabled,boatParticle);float branch=splashBranch;float spread=(branch-1.)*mix(.5,1.5,seed);
  float rise=sin(age*3.14159265)*mix(2.,6.,seed)*perspective*localSize;
  p=data.xy+vec2(spread*age*4.*perspective*localSize,rise)*texel;
  if(branch<.5){p=data.xy;rise=0.;size=vec2(2.6, .7)*perspective*localSize*(.4+age);}
  else size=vec2(.7,1.1)*perspective*localSize*mix(.75,1.4,seed);
  if(boatParticle>.5){vec2 local=(p-data.xy)/texel;p=data.xy+vec2(boatBasis.x*local.x+boatBasis.z*local.y,boatBasis.y*local.x+boatBasis.w*local.y)*texel;}
  opacity=(seed<min(.95,intensity*localDensity*.20)?1.:0.)*sin(age*3.14159265)*(.28+.22*perspective)*localStrength*(1.-step(7.5,corner.z));if(localEnabled<.5||localSize<=0.)opacity=0.;
 }
 vec2 offset=vec2(corner.x*size.x+corner.y*size.y*angle,corner.y*size.y)*texel;
 if(kind>.5&&boatParticle>.5){vec2 local=offset/texel;offset=vec2(boatBasis.x*local.x+boatBasis.z*local.y,boatBasis.y*local.x+boatBasis.w*local.y)*texel;}gl_Position=vec4((p+offset)*2.-1.,0.,1.);
}`;
export const rainParticleFragment=`precision highp float;
uniform sampler2D master,depth,solid,boatTexture;uniform mat3 boatInverse;uniform vec2 boatPhotoSize;uniform vec2 resolution;uniform float weatherDiagnostic,kind,diagnostic,rainParticleOpacity,rainImpactOpacity;uniform vec3 rainParticleColor;
${dynamicDepthGLSL}
${fogGLSL}
${lightingGLSL}
${environmentGLSL}
${precipitationLightingGLSL}
varying vec2 shape;varying float inverseDepth,opacity,particleKind,boatParticle,splashBranch;
void main(){
 if(opacity<=0.)discard;
 vec2 p=gl_FragCoord.xy/resolution;
 float sceneDepth=texture2D(depth,p).r;
 float visibility=smoothstep(-.012,.018,inverseDepth-sceneDepth);
 if(kind>.5){vec4 surface=texture2D(solid,p);if(boatParticle<.5&&(surface.r<.99||surface.g<.015))discard;visibility=smoothstep(-.04,.015,inverseDepth-sceneDepth);}
 visibility*=dynamicVisibility(p,inverseDepth,kind>.5?.006:.012);
 float form;
 if(kind<.5)form=exp(-shape.x*shape.x*3.)*smoothstep(-1.,-.75,shape.y)*(1.-smoothstep(.55,1.,shape.y));
 else form=pow(max(0.,1.-dot(shape,shape)),.65);
 float distance=clamp(1.-inverseDepth,0.,1.);
 float travel=clamp((distance-fogStart)/max(.001,1.-fogStart),0.,1.);
 float fog=fogEnabled*(1.-exp(-fogDensity*pow(travel,fogFalloff)));
 vec3 color=mix(rainParticleColor,fogColor,fog*.8);
 float alpha=form*opacity*visibility*(1.-fog*.7)*mix(rainParticleOpacity,rainImpactOpacity,step(.5,kind));
 if(envNight>.5){vec3 light=kind<.5?precipitationLight(p,distance,0.,rainLightSoftness):environmentalImpactLight(p);if(kind>.5&&boatParticle>.5){vec3 q=boatInverse*vec3(p.x*boatPhotoSize.x,(1.-p.y)*boatPhotoSize.y,1.);vec2 source=vec2(q.x/boatPhotoSize.x,1.-q.y/boatPhotoSize.y);vec4 own=texture2D(boatTexture,vec2(.5+source.x*.5,source.y));light=toLinear(own.rgb)*own.a*authoredLightingMultiplier(source)*lightingIntensity*lightingEnabled+precipitationLight(p,distance,1.,rainLightSoftness)*.08;}float lum=dot(light,vec3(.2126,.7152,.0722));float response=1.-exp(-lum*(kind<.5?rainLightResponse:impactLightStrength)*5.);vec3 tint=light/max(.001,max(light.r,max(light.g,light.b)));float influence=clamp((kind<.5?rainLightColor:impactLightColor)*response,0.,1.);color=mix(rainParticleColor,tint,influence);float ambient=kind<.5?rainAmbientBrightness:impactAmbientBrightness;float lit=kind<.5?rainIlluminatedBrightness:impactLightStrength;alpha*=clamp(precipitationGain(ambient,lit,response),0.,3.);color=mix(color,toSRGB(toLinear(fogColor)*fogAmbientBrightness),fog*.55);}

 if(weatherDiagnostic>.5){color=precipitationDiagnosticColor(clamp(inverseDepth,0.,1.));alpha=form*visibility*opacity*1.8;}
 if(diagnostic>4.5&&diagnostic<5.5){color=inverseDepth>1.?vec3(1.,.38,.18):inverseDepth>.55?vec3(.2,1.,.5):vec3(.2,.6,1.);alpha=max(alpha,form*.7*visibility);}
 gl_FragColor=vec4(color,clamp(alpha,0.,.9));
}`;
export function createParticleProgram(gl,vertex,fragment,attributes){const compile=(type,src)=>{const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;};const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));attributes.forEach((name,i)=>gl.bindAttribLocation(program,i,name));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));return program;}
export class RainParticles{
 constructor(gl,images){this.gl=gl;this.images=images;this.width=images.master.naturalWidth;this.height=images.master.naturalHeight;const exposure=pixels(images.rainExposure),water=pixels(images.waterMask),puddle=pixels(images.rainSurfaces),solid=pixels(images.solidSurfaces),depth=pixels(images.depth);
 this.harbor=new SurfaceSampler(water,exposure,this.width,this.height,0);this.puddle=new SurfaceSampler(puddle,exposure,this.width,this.height,0);this.solid=new SurfaceSampler(solid,exposure,this.width,this.height,0);
 this.depthPixels=depth;this.splashEpochs=new Int32Array(1800).fill(-1000);this.harborEvents=new Float32Array(48*4);this.puddleEvents=new Float32Array(32*4);
 this.program=createParticleProgram(gl,vs,rainParticleFragment,['data','corner']);
 this.u=Object.fromEntries(['weatherDiagnostic','rainParticleOpacity','rainImpactOpacity','rainParticleColor','boatTexture','boatInverse','boatPhotoSize','boatBasis','spatialActor','spatialActive','spatialAtlas','texel','wind','windTravel','time','fallTime','intensity','lengthScale','kind','spatterEnabled','boatSpatterEnabled','boatSpatterDensity','boatSpatterSize','boatSpatterStrength','spatterDensity','spatterSize','spatterStrength','depth','solid','resolution','diagnostic','fogEnabled','fogDensity','fogStart','fogFalloff','fogColor','master','fogDepth','photoTexel',...lightingUniforms,...environmentalUniforms].map(n=>[n,gl.getUniformLocation(this.program,n)]));
 const corners=[[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]];
 const make=(count,kind)=>{const a=[];for(let i=0;i<count;i++){const seed=seeded(i+kind*701),center=kind?this.solid.at(seeded(i+103)):null;if(kind&&!center)continue;const d=kind?[center[0],center[1],depth[center[2]*4]/255,seed]:[seeded(i+13),seeded(i+37),seeded(i+91),seed];for(let branch=0;branch<(kind?3:1);branch++)for(const c of corners)a.push(...d,...c,branch);}const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const data=new Float32Array(a);gl.bufferData(gl.ARRAY_BUFFER,data,kind?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return {buffer,count:a.length/7,data};};
 this.fall=make(9000,0);this.splash=make(1800,1);
 }
 updateEvents(time,s){let changed=false;this.splashCenters??=[];const rigid=this.images.rigid;for(let i=0;i<this.splash.count/18;i++){const seed=seeded(i+701),life=.26+.22*seed,epoch=Math.floor(time/life+seed*19);const renewed=epoch!==this.splashEpochs[i];if(renewed){this.splashEpochs[i]=epoch;this.splashCenters[i]=this.solid.at(seeded(i+103+epoch*97));}const center=this.splashCenters[i];if(!center)continue;const onBoat=!!(rigid?.active&&rigid.isBoatPixel(center[2]));let position=center.slice(0,2),depth=this.depthPixels[center[2]*4]/255;if(onBoat){const p=affinePoint(rigid.matrix,[center[0]*this.width,(1-center[1])*this.height]);position=[p[0]/this.width,1-p[1]/this.height];depth=1-s.boatObjectDepth;changed=true;}else if(!renewed&&!this.wasRigidActive)continue;for(let vertex=0;vertex<18;vertex++){const index=(i*18+vertex)*7;this.splash.data[index]=position[0];this.splash.data[index+1]=position[1];this.splash.data[index+2]=depth;
// Existing branch attribute: 0..2 static, 4..6 boat landing, 8..10 rejected boat origin.
this.splash.data[index+6]=Math.floor(vertex/6)+(onBoat?(rigid.landingAt(center[2])>.015?4:8):0);}changed=true;}this.wasRigidActive=rigid?.active;if(changed){this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.splash.buffer);this.gl.bufferSubData(this.gl.ARRAY_BUFFER,0,this.splash.data);}for(const [name,count,pool] of [['Harbor',48,this.harbor],['Puddle',32,this.puddle]]){const target=name==='Harbor'?this.harborEvents:this.puddleEvents;for(let i=0;i<count;i++){const seed=seeded(i+((name==='Harbor')?701:307));const life=s['rain'+name+'Life']*(.65+.7*seed),clock=time/Math.max(.05,life)+seed*19,epoch=Math.floor(clock),age=(clock-epoch)*life;const choice=seeded(i+epoch*197+seed*701);this.waterCenters??={Harbor:[],Puddle:[]};const cache=this.waterCenters[name];let saved=cache[i];if(!saved||saved.epoch!==epoch||saved.pool!==pool){saved={epoch,pool,center:pool.at(choice)};cache[i]=saved;}let center=saved.center;if(rigid?.active){for(let attempt=0;center&&rigid.coverageAt(center)>=.98&&attempt<32;attempt++)center=pool.at(seeded(i+epoch*197+seed*701+(attempt+1)*983));if(center&&rigid.coverageAt(center)>=.98)center=null;}saved.center=center;const density=Math.min(.99,s.rainIntensity*s['rain'+name+'Density']*.32);if(!center||seeded(i+epoch*71+901)>density){target.set([0,0,-1,seed],i*4);continue;}target.set([center[0],center[1],time-age,seed],i*4);}}}
 draw(s,motion,canvas,fogColor){if(!s.rainEnabled||s.rainIntensity<=0)return;const diagnostic=s.rainDiagnostic;if(diagnostic&&diagnostic!==5)return;const g=this.gl,u=this.u;g.useProgram(this.program);this.images.lighting.bind(u);this.images.environment.bind(u);this.images.spatial?.bind(u.spatialActor,u.spatialActive,u.spatialAtlas);g.uniform1i(u.master,0);g.uniform1i(u.fogDepth,2);g.uniform2f(u.photoTexel,1/this.width,1/this.height);g.uniform2f(u.texel,1/this.width,1/this.height);g.uniform2f(u.resolution,canvas.width,canvas.height);g.uniform2fv(u.wind,motion.wind(s));g.uniform2fv(u.windTravel,motion.windTravel);for(const [n,v]of Object.entries({time:motion.phase,fallTime:motion.fallPhase,intensity:s.rainIntensity,lengthScale:s.rainLength,spatterEnabled:+s.rainSpatterEnabled,boatSpatterEnabled:+s.rainBoatSpatterEnabled,boatSpatterDensity:s.rainBoatSpatterDensity,boatSpatterSize:s.rainBoatSpatterSize,boatSpatterStrength:s.rainBoatSpatterStrength,spatterDensity:s.rainSpatterDensity,spatterSize:s.rainSpatterSize,spatterStrength:s.rainSpatterStrength,diagnostic:s.rainDiagnostic,fogEnabled:+s.fogEnabled,fogDensity:s.fogDensity,fogStart:s.fogStart,fogFalloff:s.fogFalloff}))g.uniform1f(u[n],v);g.uniform3fv(u.fogColor,fogColor);g.uniform1f(u.weatherDiagnostic,s.weatherDiagnostic||0);g.uniform1f(u.rainParticleOpacity,s.rainParticleOpacity??1);g.uniform1f(u.rainImpactOpacity,s.rainImpactOpacity??1);const rgb=s.rainParticleColor||'#e3eff7';g.uniform3fv(u.rainParticleColor,[1,3,5].map(i=>parseInt(rgb.slice(i,i+2),16)/255));const rigid=this.images.rigid;if(rigid?.active){g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,rigid.textures.depth);const M=rigid.matrix;g.uniform4f(u.boatBasis,M[0],-M[1],-M[2],M[3]);if(s.environmentState==='Night'&&(s.rainSpatterEnabled||s.rainBoatSpatterEnabled)){g.uniform1i(u.boatTexture,13);g.uniform2f(u.boatPhotoSize,this.width,this.height);g.uniformMatrix3fv(u.boatInverse,false,affineGL(invertAffine(M)));}}g.uniform1i(u.depth,2);g.uniform1i(u.solid,6);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
 for(const [kind,batch,enabled]of [[1,this.splash,(s.rainSpatterEnabled||(rigid?.active&&s.rainBoatSpatterEnabled))&&diagnostic!==5],[0,this.fall,s.rainFallEnabled]]){if(!enabled)continue;g.uniform1f(u.kind,kind);g.bindBuffer(g.ARRAY_BUFFER,batch.buffer);g.enableVertexAttribArray(0);g.enableVertexAttribArray(1);g.vertexAttribPointer(0,4,g.FLOAT,false,28,0);g.vertexAttribPointer(1,3,g.FLOAT,false,28,16);g.drawArrays(g.TRIANGLES,0,batch.count);}
 g.disable(g.BLEND);g.disableVertexAttribArray(1);
 }
}
