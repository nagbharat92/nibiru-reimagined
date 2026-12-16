import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  authoredDefaults,
  flickerMultiplier,
  flickerEvent,
  flickerModeOptions,
  insectEligibleCategories,
  lightKey,
  groupKey,
  normalizeFlickerMode,
  LightingSystem,
} from './src/lighting.js';

const lights=JSON.parse(readFileSync(new URL('./public/scenes/harbor/lights.json',import.meta.url)));
const defaults=authoredDefaults(lights);

assert.equal(normalizeFlickerMode('gentle'),'gentle');
assert.equal(normalizeFlickerMode('steady'),'steady');
assert.equal(normalizeFlickerMode('nope'),'gentle');
assert.deepEqual(flickerModeOptions.map(([value])=>value),['gentle','steady','pulse','faulty','fluorescent','flame','unstable']);

for(const light of lights){
  const isEligible=insectEligibleCategories.has(light.category);
  assert.equal(defaults[lightKey(light.id,'insectAttraction')],isEligible);
  assert.equal(defaults[lightKey(light.id,'insectPopulation')],1);
  assert.equal(defaults[lightKey(light.id,'flickerSpeedVariation')],.18);
  assert.equal(defaults[lightKey(light.id,'flickerBurstFrequency')],.12);
  assert.equal(defaults[lightKey(light.id,'flickerBurstDuration')],.18);
  assert.equal(defaults[lightKey(light.id,'flickerTimingRandomness')],.28);
  assert.equal(defaults[lightKey(light.id,'flickerTransitionSoftness')],.45);
}

const probe={strength:1.2,speed:2.5,speedVariation:.55,burstFrequency:.3,burstDuration:.24,timingRandomness:.42,transitionSoftness:.35,randomness:.42};
const outputs=Object.fromEntries(['steady','pulse','faulty','fluorescent','flame','unstable','gentle'].map(mode=>[mode,flickerMultiplier({...probe,mode},'street-foreground',3.25,17)]));
assert.equal(outputs.steady,1);
// Event modes can all be stable at a given instant. Compare full time traces.
const traces=Object.fromEntries(['steady','pulse','faulty','fluorescent','flame','unstable'].map(mode=>[mode,Array.from({length:1800},(_,i)=>flickerMultiplier({...probe,mode},'street-foreground',i/30,17))]));
assert.equal(new Set(Object.values(traces).map(v=>JSON.stringify(v))).size,6);
for(const mode of ['faulty','fluorescent','unstable']){assert(traces[mode].some(v=>v===1));assert(traces[mode].some(v=>v<.9));}
const spec={...probe,mode:'faulty',burstFrequency:1,burstDuration:1,speed:6,transitionSoftness:0};let changes=0,stable=0,previous=1;for(let i=0;i<3600;i++){const t=i/60,v=flickerMultiplier(spec,'lamp',t,31);if(v===1)stable++;if(Math.abs(v-previous)>.2)changes++;previous=v;assert.equal(v,flickerMultiplier(spec,'lamp',t,31));}assert(stable>2400);assert(changes>30);assert.equal(flickerMultiplier({...spec,burstFrequency:0},'lamp',5,31),1);const event=flickerEvent(spec,'lamp',5,31);if(event)assert(event.length<1.2);
assert(outputs.gentle!==outputs.steady);
assert(flickerMultiplier({...probe,mode:'faulty'},'street-foreground',3.25,17)>=.08);
assert.equal(flickerMultiplier({...probe,speed:0,mode:'pulse'},'street-foreground',3.25,17),1);
assert.equal(flickerMultiplier({...probe,strength:0,mode:'flame'},'street-foreground',3.25,17),1);
assert.equal(flickerMultiplier({...probe,mode:'pulse'},'street-foreground',3.25,17),flickerMultiplier({...probe,mode:'pulse'},'street-foreground',3.25,17));

const light=lights.find(l=>l.id==='street-foreground');
const settings={...authoredDefaults([light])};
settings[lightKey(light.id,'intensity')]=1.7;
settings[lightKey(light.id,'flicker')]=false;
settings.lightingBehavior=true;
settings.lightingReference='authored';
settings.lightingIntensity=.5;
settings.occupancyEnabled=false;
settings.environmentState='Night';
settings[groupKey(light.category,'intensity')]=1;
settings[groupKey(light.category,'temperature')]=6500;
settings[groupKey(light.category,'tint')]='#ffffff';
const gl={TEXTURE0:0,TEXTURE_2D:0,RGBA:0,UNSIGNED_BYTE:0,TEXTURE8:8,TEXTURE9:9,activeTexture(){},createTexture(){return {};},bindTexture(){},texParameteri(){},pixelStorei(){},texImage2D(){},getParameter(){return 16;}};
const sys=Object.create(LightingSystem.prototype);
sys.renderer={gl,needsDraw:false,master:{naturalWidth:1344,naturalHeight:756}};
sys.settings=settings;
sys.lights=[light];
sys.runtime=new Map();
sys.time=0;
sys.initialOccupied=LightingSystem.prototype.initialOccupied;
sys.getRegions=l=>l.regions;
sys.update(0);
assert.equal(sys.effectiveSources.length,1);
assert.equal(sys.effectiveSources[0].sourceIntensity,1.7);
assert.equal(sys.effectiveSources[0].intensity,.85);
assert.equal(sys.effectiveSources[0].insectAttraction,true);
assert.equal(sys.effectiveSources[0].insectPopulation,1);

console.log('PASS flicker modes, insect defaults, legacy mode normalization and sourceIntensity propagation');