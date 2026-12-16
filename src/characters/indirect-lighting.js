import {characterTimeIllumination} from '../time-presets.js';
import {temperatureMultiplier} from '../lighting.js';
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const tint=hex=>[1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255));
/** Calibrated linear incident-light palettes. Deliberately explicit: another
 * legacy renderer disables Three.ColorManagement globally. Never alter that
 * global switch or apply gamma to textures to correct character illumination. */
export function characterIndirectLighting(s){
 const night=s.environmentState==='Night',authored=s.lightingReference==='authored';
 const color=night&&authored?temperatureMultiplier(s.nightTemperature).map((v,i)=>v*tint(s.nightTint||'#ffffff')[i]):[1,1,1];
 const preset=characterTimeIllumination[s.environmentState];
 const sky=(night?[154,172,191]:[217,226,231]).map(v=>v/255),ground=[113,107,97].map(v=>v/255);
 const intensity=(night?s.characterNightAmbient:s.characterDayAmbient)*(night&&authored?2**s.nightExposure:1);
 return {intensity:intensity*(preset?.ambient||1),sky:(preset?.sky||sky).map((v,i)=>v*color[i]*s.characterSkyContribution),ground:(preset?.ground||ground).map((v,i)=>v*color[i]*s.characterGroundBounce)};
}
