import assert from 'node:assert/strict';
import {depthWindow,depthVisibility,perspectiveScale,spawnDepth,constrainDepthControl} from './src/life-depth.js';
import {EnvironmentalLife,lifeDefaults,lifeLimits} from './src/environmental-life.js';
for(let z=0;z<=1;z+=.01){assert.equal(perspectiveScale(z,0),1);assert(perspectiveScale(z,3)>0);assert(perspectiveScale(z+.001,3)<perspectiveScale(z,3));}
assert(perspectiveScale(.1,3)/perspectiveScale(.9,3)>10);
const s={...lifeDefaults,insectsNearDepthLimit:.2,insectsFarDepthLimit:.8,insectsDepthFade:.1};let w=depthWindow(s,'insects');
for(const z of [0,.1,.81,1])assert.equal(depthVisibility(z,w),0);
assert.equal(depthVisibility(.2,w),0);assert.equal(depthVisibility(.8,w),0);assert.equal(depthVisibility(.5,w),1);assert(depthVisibility(.21,w)<depthVisibility(.25,w));
s.insectsDepthFade=0;w=depthWindow(s,'insects');assert.equal(depthVisibility(.2,w),1);assert.equal(depthVisibility(.8,w),1);
s.insectsDepthFade=.5;const a=depthVisibility(.25,depthWindow(s,'insects'));s.insectsDepthFade=1;assert(depthVisibility(.25,depthWindow(s,'insects'))<a,'wide fade remains effective, not clipped to half range');
s.insectsNearDepthLimit=.95;constrainDepthControl(s,'insects','insectsNearDepthLimit');assert.equal(s.insectsNearDepthLimit,.8);
s.insectsNearDepthLimit=.2;s.insectsFarDepthLimit=.1;constrainDepthControl(s,'insects','insectsFarDepthLimit');assert.equal(s.insectsFarDepthLimit,.2);assert.equal(depthVisibility(.2,depthWindow(s,'insects')),0);
for(const center of [undefined,0,.5,1])for(let i=0;i<100;i++){const d=spawnDepth(()=>i/100,{near:.3,far:.6,fade:.04},center);assert(d>=.3&&d<=.6);}
const settings={...lifeDefaults,rainEnabled:false,environmentState:'Night',insectsPopulation:24000,dustDensity:400};
const source={id:'lamp',category:'street',position:[.55,.3],intensity:1,depth:.2,air:{depth:.2}};
const renderer={settings,master:{naturalWidth:1344,naturalHeight:756},lighting:{scene:{defaults:{}},effectiveSources:[source]}};
const life=new EnvironmentalLife(renderer);settings.insectsPopulation=0;settings.dustDensity=0;for(let i=0;i<600;i++)life.step(1/60);
for(const a of life.attractors)a.activity=1;settings.insectsPopulation=24000;settings.dustDensity=400;life.step(1/60);assert(life.targets[0]>23000);assert.equal(life.targets[1],88000);assert.equal(life.stats.dust,88000);
const count=life.targets.slice();settings.insectsPerspectiveSizeFalloff=12;settings.dustPerspectiveSizeFalloff=12;life.step(1/60);assert.equal(life.targets[1],count[1]);assert(Math.abs(life.targets[0]-count[0])<2);
settings['light.lamp.insectPopulation']=80;life.step(1/60);assert.equal(life.targets[0],lifeLimits.insects);
life.update(1/30);assert.equal(life.simulationHz,20);assert([...life.dust.items[0].position,...life.dust.items[0].velocity].every(Number.isFinite));
settings.insectsPopulation=1;settings.dustDensity=1;life.update(.05);life.update(.05);assert.equal(life.simulationHz,20,'fade-out tails retain the bounded high-load rate');
console.log('PASS own-depth perspective, continuous fades, unclipped wide fades, valid controls, useful spawning, expanded effective counts and simulation independence');
