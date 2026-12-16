import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SpatialEnvironment,spatialDefaults} from './src/spatial.js';
import {attributePath,modifiedAttributes} from './src/attributes.js';
import {installSpatialOcclusion} from './src/support/occlusion.js';
const settings={...spatialDefaults,spatialCameraFov:50,spatialCameraHorizon:.55,spatialCameraRoll:0};const r={settings,mode:'Live',method:'Photograph',canvas:{getBoundingClientRect:()=>({left:100,top:50,width:1344*1.1,height:756*1.1})}};const x=new SpatialEnvironment(r);x.geometry={camera:{height:1}};x.camera=new THREE.PerspectiveCamera();x.cameraSync();
const projected=new THREE.Vector3(.3,0,-3).project(x.camera),direct=x.project([.3,0,3]);assert(Math.abs((projected.x+1)/2-direct[0])<1e-10);assert(Math.abs((1-projected.y)/2-direct[1])<1e-10);const uv=x.project([0,0,3]);assert(uv[1]>.5&&uv[1]<1);const near=x.project([.3,0,2]),far=x.project([.3,0,5]);assert(Math.abs(near[0]-.5)>Math.abs(far[0]-.5));assert(x.clickUV(100+1344*1.1*.4,50+756*1.1*.8).every((n,i)=>Math.abs(n-[.4,.8][i])<1e-10));console.log('PASS pinhole perspective and transformed viewport picking');
x.loaded=true;x.position=[0,0,1];x.query={findClosestPoint:p=>({success:true,isPointOverPoly:true,point:p}),computePath:(a,b)=>({success:true,path:[a,b]})};let result=x.moveToWorld([1,0,2]);assert(result.success);x.advance(.2);const midway=[...x.position];result=x.moveToWorld([-.2,0,2]);assert(result.success);assert.deepEqual(x.calculatedPath[0],midway);x.advance(10);assert.deepEqual(x.position,[-.2,0,2]);console.log('PASS world-space smooth movement and in-flight destination replacement');
x.query.computePath=(a,b)=>({success:true,path:[a,{x:0,y:0,z:1}]});assert(!x.moveToWorld([4,0,4]).success);assert.equal(x.path.length,0);console.log('PASS partial/disconnected path rejected without teleport');
settings.spatialExclusions=JSON.stringify([[...x.project([0,0,2]),.05]]);assert(x.excluded([0,0,2]));assert(attributePath('spatialSpeed').includes('Spatial Environment'));assert.equal(modifiedAttributes({...settings,spatialSpeed:1},{...settings},{}).length,1);console.log('PASS minimal exclusions and Copy Attributes integration');
const shader={uniforms:{},vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <clipping_planes_fragment>\n#include <colorspace_fragment>'};installSpatialOcclusion(shader,{photoDepth:{value:null},photoSize:{value:new THREE.Vector2(1,1)},photoBias:{value:0},depthIsRaw:{value:true},inverseFit:{value:new THREE.Vector2(1,0)},photoBoatMask:{value:null},photoBoatZ:{value:0},holdouts:{value:Array.from({length:8},()=>new THREE.Vector3())}},1);assert(shader.vertexShader.includes('spatialZ'));assert(shader.fragmentShader.includes('photoBoatMask'));console.log('PASS shared spatial occlusion helper injects the actor depth test ');

const {installGroundReceiver}=await import('./src/support/ground-receiver.js');
const receiver=new THREE.ShadowMaterial();const receiverSpatial={occluders:{owner:new Uint8Array([1]),width:1,height:1,revision:1},applyOcclusion:(m,u)=>m.onBeforeCompile=sh=>installSpatialOcclusion(sh,{photoSize:{value:new THREE.Vector2(1,1)}},u)};
installGroundReceiver(receiverSpatial,receiver,1);
const shadowShader={uniforms:{},vertexShader:THREE.ShaderLib.shadow.vertexShader,fragmentShader:THREE.ShaderLib.shadow.fragmentShader};
assert(!shadowShader.fragmentShader.includes('#include <clipping_planes_fragment>'));
receiver.onBeforeCompile(shadowShader);
assert(shadowShader.fragmentShader.includes('groundReceiverOwner'));
assert(shadowShader.fragmentShader.includes('gl_FragCoord.x/photoSize.x'));
assert(shadowShader.fragmentShader.indexOf('if(texture2D(groundReceiverOwner')>shadowShader.fragmentShader.indexOf('void main()'));
assert(shadowShader.fragmentShader.indexOf('if(texture2D(groundReceiverOwner')<shadowShader.fragmentShader.indexOf('gl_FragColor = vec4'));
assert.equal(shadowShader.uniforms.groundReceiverOwner.value.image.data[0],255);
receiverSpatial.groundReceiver.texture.dispose();receiver.dispose();
console.log('PASS actual ShadowMaterial receives its foreground holdout at main despite lacking the clipping include');

// Cursor queries and movement share one validator, with no query-time mutation.
const readOnly=new SpatialEnvironment(r);readOnly.loaded=true;readOnly.camera=x.camera;readOnly.geometry=x.geometry;readOnly.cameraSync();readOnly.position=[0,0,1];readOnly.s.spatialExclusions='[]';
readOnly.query={findClosestPoint:p=>({success:true,isPointOverPoly:true,point:p}),computePath:(a,b)=>({success:true,path:[a,b]})};
const identity=readOnly.query,initialPath=readOnly.path,initialMessage=readOnly.message,accepted=[];readOnly.onDestinationAccepted=value=>accepted.push(value);
const candidate=readOnly.validateWorld([1,0,2]);assert(candidate.success);assert.equal(readOnly.query,identity);assert.equal(readOnly.path,initialPath);assert.equal(readOnly.destination,null);assert.equal(readOnly.message,initialMessage);assert.equal(accepted.length,0);
const committed=readOnly.moveToWorld([1,0,2]);assert(committed.success);assert.deepEqual(committed.destination,candidate.destination);assert.deepEqual(accepted[0].destination,committed.destination);
readOnly.moveToWorld([.5,0,2],{feedback:false});assert.equal(accepted.length,1);
const retainedDestination=[...readOnly.destination];readOnly.query.findClosestPoint=p=>({success:true,isPointOverPoly:false,point:p});assert(!readOnly.moveToWorld([2,0,2]).success);assert.deepEqual(readOnly.destination,retainedDestination);assert.equal(accepted.length,1);
console.log('PASS pure navigation validation, exact accepted feedback destination, suppressed restore commands and rejection isolation');
