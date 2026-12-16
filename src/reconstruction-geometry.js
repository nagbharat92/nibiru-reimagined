// Adapted from PlayBanana3 makeLayer/findBreaks. MIT (c) 2026 Shikhar Mishra.
// See ../THIRD_PARTY_NOTICES.md. Relative inverse depth is not metric geometry.
export const TAN_HALF_FOV=Math.tan(Math.PI/6); // source horizontal FOV: 60 degrees
export function buildGeometry(pixels,width,height,s){
 const cols=Math.min(width,Math.round(s.reconstructionResolution)),rows=Math.max(2,Math.round(cols*height/width));
 const positions=new Float32Array((cols+1)*(rows+1)*3),uvs=new Float32Array((cols+1)*(rows+1)*2),logs=new Float32Array((cols+1)*(rows+1));
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  const u=x/cols,v=y/rows,p=y*(cols+1)+x;
  const sx=Math.min(width-1,Math.floor(u*width)),sy=Math.min(height-1,Math.floor(v*height));
  let d=pixels[(sy*width+sx)*4]/255;if(s.invert)d=1-d;d=Math.max(0,Math.min(1,(d-s.low)/Math.max(.01,s.high-s.low)));
  // Positive finite distance, up to 12.5 relative units at black. Strength scales
  // inverse-depth variation, not a metric depth estimate. Zero yields a flat plane.
  const z=1/(.08+.92*d*s.strength);logs[p]=Math.log(z);
  positions.set([(2*u-1)*TAN_HALF_FOV*z,(1-2*v)*TAN_HALF_FOV*height/width*z,-z],p*3);uvs.set([u,1-v],p*2);
 }
 const triangles=[];let rejected=0;
 const add=(a,b,c)=>{const maxStep=Math.max(Math.abs(logs[a]-logs[b]),Math.abs(logs[b]-logs[c]),Math.abs(logs[c]-logs[a]));if(s.rejectDiscontinuities&&maxStep>Math.log(1+s.discontinuityThreshold)){rejected++;return;}triangles.push(a,b,c);};
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const a=y*(cols+1)+x,b=a+1,c=a+cols+1,d=c+1;
  // Both triangles' diagonal b-c is tested, unlike the reference's axis-only checks.
  add(a,c,b);add(b,c,d);
 }
 return{positions,uvs,indices:new Uint32Array(triangles),cols,rows,rejected,triangles:triangles.length/3};
}
export function expandGeometry(g){const data=new Float32Array(g.indices.length*5),lines=new Float32Array(g.indices.length*10);let k=0,l=0;const put=(target,offset,index)=>{target.set(g.positions.subarray(index*3,index*3+3),offset);target.set(g.uvs.subarray(index*2,index*2+2),offset+3);};for(let t=0;t<g.indices.length;t+=3){for(let j=0;j<3;j++){const a=g.indices[t+j],b=g.indices[t+(j+1)%3];put(data,k,a);k+=5;put(lines,l,a);put(lines,l+5,b);l+=10;}}return{data,lines};}
