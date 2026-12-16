// Establish spatial owners first, then attenuate each owner's contribution by
// depth. Never renormalize rejected light onto a different source.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ASPECT=756/1344;
export const residualOwner=63; // Unassigned photographic differences, not a light entity.
export function depthWeight(r,distance){if(!r.depthEnabled)return 1;const near=Math.min(r.depthNear,r.depthFar),far=Math.max(r.depthNear,r.depthFar),soft=Math.max(0,r.depthSoftness||0);if(!soft)return distance>=near&&distance<=far?1:0;const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};return smooth((distance-near+soft)/soft)*smooth((far+soft-distance)/soft);}
export function regionWeight(r,x,y){let nx=x-r.x,ny=(y-r.y)*ASPECT;const a=r.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),rx=(nx*c+ny*s)/Math.max(.0005,r.width/2),ry=(-nx*s+ny*c)/Math.max(.0005,r.height*ASPECT/2);let dist=Math.sqrt(rx*rx+ry*ry);if(r.shape==='polygon'&&r.points.length>=3){let inside=false,edge=Infinity;for(let i=0,j=r.points.length-1;i<r.points.length;j=i++){const A=r.points[i],B=r.points[j];if((A[1]>y)!==(B[1]>y)&&x<(B[0]-A[0])*(y-A[1])/(B[1]-A[1])+A[0])inside=!inside;const dx=B[0]-A[0],dy=(B[1]-A[1])*ASPECT,px=x-A[0],py=(y-A[1])*ASPECT,t=clamp((px*dx+py*dy)/Math.max(1e-12,dx*dx+dy*dy),0,1);edge=Math.min(edge,Math.hypot(px-t*dx,py-t*dy));}if(!inside)return 0;dist=1-clamp(edge/Math.max(.001,Math.min(r.width,r.height*ASPECT)*.5),0,1);}if(dist>=1)return 0;const edge=clamp((1-dist)/Math.max(.01,r.feather),0,1);return edge*edge*(3-2*edge)*Math.exp(-r.falloff*dist*dist*2);}
function sampleDepth(depth,w,h,x,y){if(!depth)return .5;const px=clamp(x*w-.5,0,w-1),py=clamp(y*h-.5,0,h-1),x0=Math.floor(px),y0=Math.floor(py),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),tx=px-x0,ty=py-y0,i00=y0*w+x0,i10=y0*w+x1,i01=y1*w+x0,i11=y1*w+x1,a=depth[i00]*(1-tx)+depth[i10]*tx,b=depth[i01]*(1-tx)+depth[i11]*tx;return a*(1-ty)+b*ty;}
export function partitionSources(sources,w=672,h=378,depth=null){const data=new Uint8Array(w*2*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const px=(x+.5)/w,py=(y+.5)/h,distance=sampleDepth(depth,w,h,px,py);let ids=[0,0,0,0],weights=[0,0,0,0],compatibility=[0,0,0,0];
  for(let i=0;i<sources.length;i++){const l=sources[i],dx=px-l.x,dy=(py-l.y)*(h/w),d=dx*dx+dy*dy;let spatial=0,filtered=0;for(const r of l.regions){const v=regionWeight(r,px,py);spatial=Math.max(spatial,v);filtered=Math.max(filtered,v*depthWeight(r,distance));}const weight=spatial*(1+2*Math.exp(-d/.00045));if(weight>weights[3]){let slot=3;while(slot>0&&weight>weights[slot-1]){weights[slot]=weights[slot-1];ids[slot]=ids[slot-1];compatibility[slot]=compatibility[slot-1];slot--;}weights[slot]=weight;ids[slot]=i;compatibility[slot]=spatial>0?filtered/spatial:0;}}
  let sum=weights.reduce((a,b)=>a+b,0);if(sum<1e-8){ids[0]=residualOwner;weights[0]=1;compatibility[0]=1;sum=1;}
  const idx=((h-1-y)*w*2+x)*4,jdx=idx+w*4;let used=0;for(let j=0;j<4;j++){data[idx+j]=ids[j];const budget=j===3?255-used:Math.min(255-used,Math.round(weights[j]/sum*255));used+=budget;data[jdx+j]=Math.round(budget*compatibility[j]);}
 }
 return data;
}
if(typeof self!=='undefined')self.onmessage=({data:{id,sources,depth,width=672,height=378}})=>{const start=performance.now(),data=partitionSources(sources,width,height,depth);self.postMessage({id,data,ms:performance.now()-start},[data.buffer]);};
