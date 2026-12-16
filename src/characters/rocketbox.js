import {Box3,Vector3} from 'three';
const b=name=>'Bip01_'+name.replaceAll(' ','_');
const leg=s=>({thigh:b(s+' Thigh'),shin:b(s+' Calf'),foot:b(s+' Foot'),toe:b(s+' Toe0')});
const arm=s=>({shoulder:b(s+' Clavicle'),upperArm:b(s+' UpperArm'),forearm:b(s+' Forearm'),hand:b(s+' Hand'),fingers:Object.fromEntries(['thumb','index','middle','ring','pinky'].map((name,i)=>[name,[b(s+' Finger'+i),b(s+' Finger'+i+'1'),b(s+' Finger'+i+'2')]]))});
export const rocketboxMapping=Object.freeze({hips:b('Pelvis'),left:leg('L'),right:leg('R'),spine:b('Spine'),chest:b('Spine2'),neck:b('Neck'),head:b('Head'),leftArm:arm('L'),rightArm:arm('R')});
export function normalizeCharacter(model,height){model.updateMatrixWorld(true);const box=new Box3().setFromObject(model),naturalHeight=box.max.y-box.min.y;model.scale.setScalar(height/naturalHeight);model.updateMatrixWorld(true);return {naturalHeight,height,bounds:box.getSize(new Vector3()).toArray()};}
export function prepareAppearance(model){model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;for(const m of [].concat(o.material)){if(m.transparent){m.alphaTest=.02;m.depthWrite=false;o.renderOrder=1;}}});}
export function disposeModel(model){const resources=new Set();model.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const m of [].concat(o.material??[])){resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v);}if(o.skeleton)resources.add(o.skeleton);});for(const r of resources)r.dispose();model.removeFromParent();}
