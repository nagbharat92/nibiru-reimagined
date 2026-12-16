import assert from 'node:assert/strict';
import fs from 'node:fs';
import {environmentDefaults,airDefaults,temperatureToSlider,sliderToTemperature} from './src/environment-settings.js';
import {environmentFrame,bloomBlurPlan} from './src/environment-lighting.js';
import {temperatureMultiplier} from './src/lighting.js';
import {attributePath,modifiedAttributes,attributesText} from './src/attributes.js';
const lights=JSON.parse(fs.readFileSync(new URL('./public/scenes/harbor/lights.json',import.meta.url)));
assert.equal(lights.length,42);
for(const light of lights){const a=airDefaults(light,.5);assert(['radial','cone','window'].includes(a.shape));for(const [k,v]of Object.entries(a))if(typeof v==='number')assert(Number.isFinite(v)&&v>=0,k);assert(a.depth<=1);assert(a.radius>0);assert(a.depthReach>0);if(['residential','distant'].includes(light.category)){assert.equal(a.shape,'window');assert(a.scatter<.25);assert(a.halo<.2);assert(a.depth>.6);}if(light.category==='street'){assert.equal(a.shape,'cone');assert.equal(a.direction,90);}}
assert.equal(environmentDefaults.groundMistEnabled,false);assert.equal(environmentDefaults.atmosphereMovementEnabled,false);assert.equal(environmentDefaults.humidity,.25);
for(const k of [1000,1800,2700,4000,6500,10000,20000,40000])assert(Math.abs(sliderToTemperature(temperatureToSlider(k))-k)<=5);
assert.deepEqual(temperatureMultiplier(6500),[1,1,1]);assert(temperatureMultiplier(40000)[2]>temperatureMultiplier(1000)[2]);assert(temperatureToSlider(4000)-temperatureToSlider(2700)>temperatureToSlider(40000)-temperatureToSlider(38700));
for(const [k,v]of Object.entries(environmentDefaults)){const changed=typeof v==='number'?v+.1:typeof v==='boolean'?!v:'#00aaff';const changes=modifiedAttributes({...environmentDefaults,[k]:changed},environmentDefaults,{});assert.equal(changes.length,1,k);assert(attributesText('Harbor',changes).includes(k));}
for(const [k,path]of [['light.street-foreground.air.reach','Atmospheric Influence'],['light.street-foreground.air.bloom','Optical Effects'],['reflectionRipple','Reflection Response'],['groundMistEnabled','Ground Mist'],['rainLightResponse','Light Response'],['nightWetHighlightPreservation','Surface Wetness']])assert(attributePath(k).includes(path));
assert.equal(environmentFrame.aspect,756/1344);
assert.deepEqual(bloomBlurPlan(-2),{radius:0,low:0,high:0,mix:0});
assert.deepEqual(bloomBlurPlan(6),{radius:6,low:6,high:6,mix:0});
console.log('PASS 42 authored atmospheric defaults: restrained window/distant sources, downward street lamps and conservative depth');
console.log('PASS nonlinear 1000–40000 K controls preserve neutral colors and warm-range precision');
console.log('PASS optional mist/movement defaults, independent humidity and every new global attribute family');
