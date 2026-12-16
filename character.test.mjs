import assert from 'node:assert/strict';
import {authoredDefaults,parameterGroups,locomotionConfig,changedAttributes,attributesText} from './src/characters/config.js';
import {rocketboxMapping} from './src/characters/rocketbox.js';
import {validateConfig} from 'three-procedural-locomotion';
assert.deepEqual(changedAttributes({...authoredDefaults}),{});
const s={...authoredDefaults,armSwing:22,height:1.9,currentPosition:[1,2,3],skeleton:true};assert.deepEqual(changedAttributes(s),{Character:{Height:1.9},Locomotion:{'Arm swing':22}});assert(!attributesText(s).includes('currentPosition'));assert(!attributesText(s).includes('skeleton'));
for(const entries of Object.values(parameterGroups))for(const [key,,min,max] of entries)for(const v of [min,max])validateConfig({...locomotionConfig(authoredDefaults),[key]:v});
assert.equal(rocketboxMapping.left.shin,'Bip01_L_Calf');assert.equal(rocketboxMapping.leftArm.fingers.index.length,3);
console.log('PASS authored diffs, transient exclusions, all native slider endpoint ranges and Biped mapping');
