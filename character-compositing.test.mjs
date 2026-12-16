import assert from 'node:assert/strict';
import {characterIndirectLighting} from './src/characters/indirect-lighting.js';
import {harborCharacterDefaults} from './src/characters/harbor.js';
import {modifiedAttributes} from './src/attributes.js';
const s={...harborCharacterDefaults,environmentState:'Night',lightingReference:'authored',nightExposure:0,nightTemperature:6500,nightTint:'#ffffff'};
const a=characterIndirectLighting(s);assert.equal(a.intensity,.8);assert(a.sky.every(v=>v>0));assert(a.ground.every(v=>v>0));
assert.equal(characterIndirectLighting({...s,characterNightAmbient:0}).intensity,0);
assert.deepEqual(characterIndirectLighting({...s,characterSkyContribution:0}).sky,[0,0,0]);
assert.deepEqual(characterIndirectLighting({...s,characterGroundBounce:0}).ground,[0,0,0]);
assert.equal(characterIndirectLighting({...s,nightExposure:1}).intensity,a.intensity*2);
assert.deepEqual(characterIndirectLighting({...s,nightTint:'#000000'}).sky,[0,0,0]);
const gray=characterIndirectLighting({...s,nightTint:'#808080'});assert(Math.abs(gray.sky[0]/a.sky[0]-.2158605)<1e-6);
assert.deepEqual(characterIndirectLighting({...s,lightingReference:'on',nightExposure:3,nightTemperature:2000,nightTint:'#000000'}),a);
const warm=characterIndirectLighting({...s,nightTemperature:2000});assert(warm.sky[2]<a.sky[2]);
const day=characterIndirectLighting({...s,environmentState:'Day'});assert.equal(day.intensity,1.2);assert.deepEqual(day.sky,[217,226,231].map(v=>v/255));assert.deepEqual(day.ground,[113,107,97].map(v=>v/255));
for(const k of ['characterDayAmbient','characterNightAmbient','characterSkyContribution','characterGroundBounce','characterLocalResponse','characterExposure']){const changed=modifiedAttributes({...harborCharacterDefaults,[k]:harborCharacterDefaults[k]+.1},harborCharacterDefaults,{});assert(changed.some(v=>v.key===k));}
console.log('PASS independent indirect zero values, single ambient exposure, linear tint/temperature, reference bypass, exact daytime palettes and Copy Attributes controls');
