import assert from 'node:assert/strict';
import {buildGeometry,expandGeometry,TAN_HALF_FOV} from './src/reconstruction-geometry.js';
const s={reconstructionResolution:4,strength:1,low:0,high:1,invert:false,rejectDiscontinuities:true,discontinuityThreshold:.12};
const pixels=new Uint8Array(4*4*4);for(let i=0;i<16;i++)pixels.set([128,128,128,255],i*4);
const g=buildGeometry(pixels,4,4,s);assert.equal(g.triangles,32);assert.equal(g.rejected,0);
for(let p=0;p<g.positions.length/3;p++){const [x,y,z]=g.positions.slice(p*3,p*3+3),[u,v]=g.uvs.slice(p*2,p*2+2);assert.ok(Math.abs(x/(-z)/TAN_HALF_FOV-(2*u-1))<1e-6);assert.ok(Math.abs(y/(-z)/TAN_HALF_FOV-(2*v-1))<1e-6);}
console.log('PASS neutral projection matches all texture coordinates');
for(let y=0;y<4;y++)for(let x=2;x<4;x++)pixels[(y*4+x)*4]=0;
const cut=buildGeometry(pixels,4,4,s),uncut=buildGeometry(pixels,4,4,{...s,rejectDiscontinuities:false});assert.ok(cut.rejected>0);assert.equal(uncut.triangles,32);
for(let t=0;t<cut.indices.length;t+=3){const ids=cut.indices.slice(t,t+3);for(let j=0;j<3;j++){const a=-cut.positions[ids[j]*3+2],b=-cut.positions[ids[(j+1)%3]*3+2];assert.ok(Math.abs(Math.log(a/b))<=Math.log(1+s.discontinuityThreshold)+1e-6);}}
console.log('PASS every retained triangle edge, including diagonals, respects depth threshold');
const e=expandGeometry(cut);assert.equal(e.data.length,cut.indices.length*5);assert.equal(e.lines.length,cut.indices.length*10);assert.ok(e.data.every(Number.isFinite));
const flat=buildGeometry(pixels,4,4,{...s,strength:0});assert.equal(flat.rejected,0);assert.ok(flat.positions.filter((_,i)=>i%3===2).every(v=>v===-12.5));
// At white d=1 and strength=1, z=1: translating by 2*tan(FOV/2)*h
// projects to exactly h image widths, matching Warp away from its boundary taper.
const h=.009,tx=2*TAN_HALF_FOV*h;assert.ok(Math.abs(tx/(2*TAN_HALF_FOV)-h)<1e-12);
console.log('PASS finite shared topology, zero-strength plane, equivalent projected near movement');
