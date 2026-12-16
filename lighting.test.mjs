import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {authoredDefaults,random01,temperatureMultiplier,lightKey,LightingSystem,flickerMultiplier,intervalToSlider,sliderToInterval} from './src/lighting.js';
import {partitionSources,regionWeight,depthWeight,residualOwner} from './src/lighting-partition.js';
import {modifiedAttributes,attributesText} from './src/attributes.js';
const lights=JSON.parse(readFileSync(new URL('./public/scenes/harbor/lights.json',import.meta.url)));
assert.equal(lights.length,42);assert.equal(new Set(lights.map(l=>l.id)).size,42);
for(const l of lights){assert(l.name&&l.category);assert(l.x>=0&&l.x<=1&&l.y>=0&&l.y<=1);assert(l.regions.length);}
const defaults=authoredDefaults(lights),settings={...defaults};assert.equal(modifiedAttributes(settings,defaults,{}).length,0);
const key=lightKey(lights[0].id,'intensity');settings[key]=1.4;settings['light.street-foreground.region.9.width']=.1;
const changes=modifiedAttributes(settings,defaults,{});assert.equal(changes.length,2);assert(attributesText('Harbor',changes).includes('Not authored'));
assert.deepEqual(temperatureMultiplier(6500),[1,1,1]);assert(temperatureMultiplier(1800)[2]<temperatureMultiplier(9000)[2]);
assert.equal(random01(17,'a'),random01(17,'a'));assert.notEqual(random01(17,'a'),random01(18,'a'));
const occupancy=Object.create(LightingSystem.prototype);occupancy.settings={...defaults};occupancy.lights=lights;
const initial=occupancy.occupancySnapshot();occupancy.settings.occupancySeed=4242;assert.notDeepEqual(occupancy.occupancySnapshot(),initial);occupancy.settings.occupancySeed=defaults.occupancySeed;assert.deepEqual(occupancy.occupancySnapshot(),initial);
occupancy.settings.occupancyTime=3;assert(occupancy.occupancySnapshot().filter(Boolean).length<initial.filter(Boolean).length);
const r={shape:'ellipse',x:.5,y:.5,width:.2,height:.2/(756/1344),rotation:0,feather:.5,falloff:1.2,points:[]};assert.equal(regionWeight(r,.5,.5),1);assert.equal(regionWeight(r,.8,.5),0);
assert(Math.abs(regionWeight(r,.54,.5)-regionWeight({...r,rotation:90},.54,.5))<1e-10);
const sources=[{x:.45,y:.5,regions:[r]},{x:.55,y:.5,regions:[r]}],w=16,h=9,partition=partitionSources(sources,w,h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w*2+x+w)*4;assert.equal(partition[j]+partition[j+1]+partition[j+2]+partition[j+3],255);for(let k=0;k<4;k++)assert(partition[(y*w*2+x)*4+k]<2||partition[(y*w*2+x)*4+k]===residualOwner);}
console.log('PASS 42 stable authored sources, flattened defaults, added-region copying and neutral RGB temperature');
console.log('PASS deterministic occupancy, late-night probabilities, circular pixel-space rotation and normalized partition weights');

const restrict={...r,depthEnabled:true,depthNear:.2,depthFar:.4,depthSoftness:.05};
assert.equal(depthWeight(restrict,.3),1);assert.equal(depthWeight(restrict,.6),0);assert(depthWeight(restrict,.425)>0&&depthWeight(restrict,.425)<1);
const shared=[{x:.5,y:.5,regions:[restrict]},{x:.5,y:.5,regions:[r]}];const attenuated=partitionSources(shared,1,1,new Float32Array([.8]));
assert.equal(attenuated[4],0);assert(attenuated[5]>=127&&attenuated[5]<=128);assert.equal(attenuated[6]+attenuated[7],0);
const rejected=partitionSources(shared.map(l=>({...l,regions:[restrict]})),1,1,new Float32Array([.8]));assert.equal(rejected.slice(4).reduce((a,b)=>a+b,0),0);
for(const seconds of [0,.5,1,5,10,30,60,120,600])assert.equal(sliderToInterval(intervalToSlider(seconds)),seconds);
const flicker={strength:1.5,speed:6,randomness:1,mode:'gentle'};const samples=Array.from({length:120},(_,i)=>flickerMultiplier(flicker,'street-foreground',i*.1,17));assert(Math.max(...samples)-Math.min(...samples)>.5);assert(samples.every(v=>v>=0));
assert.equal(flickerMultiplier({...flicker,strength:0},'a',4,17),1);assert.equal(flickerMultiplier({...flicker,speed:0},'a',4,17),1);
assert.notEqual(flickerMultiplier({...flicker,randomness:0},'a',4,17),flickerMultiplier(flicker,'a',4,17));
console.log('PASS depth-softened per-region constraints do not reassign rejected ownership; nonlinear intervals and expanded flicker have meaningful zeros');
