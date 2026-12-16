import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {rainDefaults,RainMotion} from './src/rain.js';
const s={...rainDefaults},r=new RainMotion();r.advance(.01,s);assert.equal(r.phase,.01);assert.equal(r.fallPhase,.01);
s.rainSpeed=0;r.advance(.01,s);assert.equal(r.phase,.02);assert.equal(r.fallPhase,.01);
s.rainEnabled=false;r.advance(.01,s);assert.equal(r.phase,.02);
s.rainEnabled=true;s.rainIntensity=0;r.advance(.01,s);assert.equal(r.phase,.02);
s.rainIntensity=5;s.windStrength=0;s.rainSpeed=1;r.advance(.01,s);assert.equal(r.phase,.03);assert.deepEqual(r.wind(s),[0,0]);
s.windDirection=90;s.windStrength=3;assert(Math.abs(r.wind(s)[0]-3)<1e-9);assert(Math.abs(r.wind(s)[1])<1e-9);
r.reset();r.advance(10,s);assert.equal(r.phase,.05);assert.equal(r.fallPhase,.05);r.paused=true;r.advance(.01,s);assert.equal(r.phase,.05);
console.log('PASS independent intensity/wind, separate fall/impact clocks, pause/reset and frame-gap clamp');
for(const name of ['rain-surfaces.png','rain-exposure.png']){const b=readFileSync('public/scenes/harbor/'+name);assert.equal(b.readUInt32BE(16),1344);assert.equal(b.readUInt32BE(20),756);}
const meta=JSON.parse(readFileSync('public/scenes/harbor/rain-mask-metadata.json'));
for(const source of meta.sources){const b=readFileSync('public/scenes/harbor/'+source.name);assert.equal(createHash('sha256').update(b).digest('hex'),source.sha256);}
console.log('PASS registered derived rain textures and preserved supplied source JPEGs');

const {particleDepth,SurfaceSampler,seeded}=await import('./src/rain-particles.js');assert(particleDepth(.5)>1);assert(particleDepth(5)<.35);assert(seeded(17)>=0&&seeded(17)<1);const tinyMask=new Uint8Array([255,255,255,255,255,255,255,255]),tinyExposure=new Uint8Array([0,0,0,255,128,0,0,255]);const sampler=new SurfaceSampler(tinyMask,tinyExposure,2,1);assert.equal(sampler.indices.length,1);assert.deepEqual(sampler.at(.4),[.75,.5,1]);assert.equal(sampler.total,128/255);console.log('PASS continuous near/far camera depth and exposure-weighted surface sampling with zero sheltered candidates');
