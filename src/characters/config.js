import {defaultConfig} from 'three-procedural-locomotion';
export const characterCatalog=Object.freeze([
 {id:'Male_Adult_04',name:'Male Adult 04 · practical',url:'/public/characters/Male_Adult_04.mid.glb'},
 {id:'Male_Adult_01',name:'Male Adult 01 · casual',url:'/public/characters/Male_Adult_01.mid.glb'},
 {id:'Female_Adult_03',name:'Female Adult 03 · casual',url:'/public/characters/Female_Adult_03.mid.glb'}
]);
export const parameterGroups={
 Movement:[['walkSpeed','Walking speed',.2,1.7,.05,' m/s'],['runSpeed','Running speed',3.1,5.5,.1,' m/s'],['acceleration','Acceleration',.5,6,.1,' m/s²'],['deceleration','Deceleration',.5,8,.1,' m/s²'],['turnSpeed','Turning speed',30,360,5,'°/s']],
 Locomotion:[['stepLength','Maximum step length',.2,.95,.01,' m'],['stepHeight','Step height',.02,.25,.005,' m'],['stepFrequency','Gait frequency',1.4,3.5,.05,' steps/s'],['dutyFactor','Foot contact fraction',.51,.8,.01,''],['pelvisObliquity','Pelvis sway',0,9,.5,'°'],['armSwing','Arm swing',0,35,1,'°'],['speedEasing','Speed easing',0,.6,.02,' s']]
};
export const characterDefaults=Object.freeze({character:'Male_Adult_04',height:1.78,appearanceVariant:'Original',...Object.fromEntries(Object.values(parameterGroups).flat().map(([key])=>[key,defaultConfig[key]]))});
export const environmentDefaults=Object.freeze({terrain:'Flat',lightDirection:35,lightIntensity:2.6,ambientIntensity:1.1,groundShadow:true});
export const authoredDefaults=Object.freeze({...characterDefaults,...environmentDefaults});
export function locomotionConfig(settings){return Object.fromEntries(Object.values(parameterGroups).flat().map(([key])=>[key,settings[key]]));}
export function changedAttributes(settings){const names={appearanceVariant:['Character','Appearance variant'],character:['Character','Character'],height:['Character','Height'],terrain:['Environment','Terrain'],lightDirection:['Environment','Lighting direction'],lightIntensity:['Environment','Lighting intensity'],ambientIntensity:['Environment','Ambient lighting'],groundShadow:['Environment','Ground shadow']};for(const [group,entries] of Object.entries(parameterGroups))for(const [key,label] of entries)names[key]=[group,label];const out={};for(const [key,baseline] of Object.entries(authoredDefaults)){if(settings[key]===baseline)continue;const [group,name]=names[key];(out[group]??={})[name]=settings[key];}return out;}
export function attributesText(settings){return JSON.stringify({system:'NiBiRu shared character',schemaVersion:1,changes:changedAttributes(settings)},null,2);}
