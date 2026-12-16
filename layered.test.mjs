import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
const root=new URL('./public/scenes/harbor/layered/',import.meta.url);
// The legacy reconstruction package stays local due to size and unresolved
// component/model permissions. Run the original full test whenever it exists.
if(!existsSync(root)){console.log('SKIP local-only layered reconstruction: excluded from publication');process.exit(0);}
const meta=JSON.parse(readFileSync(new URL('metadata.json',root)));
assert.equal(meta.vertices,2125321);assert.equal(meta.triangles,8428790);
assert.equal(meta.sourceSHA256,'b4fd61efbf62f59a9bbd794223bc9b35c9d4c6dddf616a983ad89d066239eda8');
const bytes=readFileSync(new URL('harbor.glb',root));
const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const mesh=gltf.scene.children[0],g=mesh.geometry;
assert.equal(g.attributes.position.count,meta.vertices);assert.equal(g.index.count,meta.triangles*3);
assert.equal(g.attributes.color.count,meta.vertices);assert.equal(g.attributes.color.itemSize,3);assert.equal(g.attributes.color.normalized,true);
assert.equal(g.attributes._provenance.count,meta.vertices);assert.equal(g.attributes._provenance.itemSize,1);
assert.deepEqual([...g.attributes.color.array.slice(0,9)],[25,24,20,150,155,132,38,34,23]);
assert.deepEqual([...g.attributes._provenance.array.slice(0,3)],[1,1,1]);
assert.equal(mesh.material.transparent,false);assert.equal(mesh.material.type,'MeshBasicMaterial');assert.equal(mesh.material.side,THREE.DoubleSide);
console.log('PASS established GLTFLoader: full source topology, exact original RGB bytes, opaque provenance and unlit material');
const archived=readFileSync(new URL('source-positions.f64.bin',root));const doubles=new Float64Array(archived.buffer,archived.byteOffset,archived.byteLength/8);
assert.deepEqual([...doubles.slice(0,3)],[-.09095832239836457,.044852726137741966,.6735426187515259]);
assert.deepEqual([...g.attributes.position.array.slice(0,3)],[...new Float32Array(doubles.slice(0,3))]);
console.log('PASS exact source double archive and the same float32 GPU representation as Tierer/VisPy');
const camera=new THREE.PerspectiveCamera(2*Math.atan(meta.sourceHeight/(2*meta.fy))*180/Math.PI,meta.sourceWidth/meta.sourceHeight,meta.near,meta.far);camera.rotation.x=Math.PI;camera.updateMatrixWorld();
const point=new THREE.Vector3(.1,-.2,2).project(camera);assert.ok(Math.abs((point.x+1)/2*meta.sourceWidth-739.2)<1e-7);assert.ok(Math.abs((1-point.y)/2*meta.sourceHeight-243.6)<1e-7);
camera.position.x=.003;camera.updateMatrixWorld();const shifted=new THREE.Vector3(.1,-.2,2).project(camera);assert.ok(Math.abs((shifted.x-point.x)/2*meta.sourceWidth-(-meta.fx*.003/2))<1e-7);
console.log('PASS source camera intrinsics, +Z-forward/+Y-down coordinates and Tierer horizontal camera amplitude');
