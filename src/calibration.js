// Scene-specific pinhole camera. Image UV is bottom-up; UI horizon is top-down.
// Heights are relative camera-to-plane distances, not metric reconstruction.
export const calibrationDefaults={cameraHorizon:.55,cameraFov:50,cameraRoll:0,harborPlaneHeight:1,courtyardPlaneHeight:.72,harborPlaneStretch:1,courtyardPlaneStretch:1};
export const calibrationKeys=Object.keys(calibrationDefaults);
export function transform(m,p){const x=m[0]*p[0]+m[3]*p[1]+m[6],y=m[1]*p[0]+m[4]*p[1]+m[7],w=m[2]*p[0]+m[5]*p[1]+m[8];return [x/w,y/w,w];}
export function inverse(m){const [a,d,g,b,e,h,c,f,i]=m,A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,det=a*A+b*B+c*C;return [A,B,C,c*h-b*i,a*i-c*g,b*g-a*h,b*f-c*e,c*d-a*f,a*e-b*d].map(v=>v/det);}
export function planeProjection(s,aspect,plane){const t=2*Math.tan(s.cameraFov*Math.PI/360),roll=s.cameraRoll*Math.PI/180,pitch=Math.atan((.5-s.cameraHorizon)*t*Math.cos(roll)),c=Math.cos(pitch),n=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll),height=s[plane+'PlaneHeight'],stretch=s[plane+'PlaneStretch'];
 const column=(x,y,z)=>{const cy=c*y+n*z,cz=-n*y+c*z,rx=cr*x-sr*cy,ry=sr*x+cr*cy;return [.5*cz+rx/(aspect*t),.5*cz+ry/t,cz];};
 const forward=[...column(1,0,0),...column(0,0,stretch),...column(0,-height,0)],backward=inverse(forward);
 // Fixed surface-space radius calibrated once at a representative location.
 // No depth-map or event-dependent multiplier is applied to the radius.
 const dt=2*Math.tan(calibrationDefaults.cameraFov*Math.PI/360),dp=Math.atan((.5-calibrationDefaults.cameraHorizon)*dt),v=plane==='harbor'?.14:.31;
 const unit=calibrationDefaults[plane+'PlaneHeight']*(1344/756)*dt/(1344*(Math.sin(dp)-(v-.5)*dt*Math.cos(dp)));
 return {forward,backward,unit,baseRadius:plane==='harbor'?37:13};
}
// Separate families: dock long edges and warehouse facade horizontals. These
// are observed image guides, not a claim of one Manhattan frame for the image.
export const calibrationGuides=[{name:'Dock edges',lines:[[[.34,.81],[.70,.675]],[[.556,.89],[.806,.694]]]},{name:'Warehouse facade',lines:[[[.178,.206],[.408,.302]],[[.233,.406],[.369,.429]]]}];
export function vanishingPoint(lines){const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=lines.map(([a,b])=>cross([...a,1],[...b,1])),p=cross(...l);return [p[0]/p[2],p[1]/p[2]];}
export class CalibrationOverlay{
 constructor(canvas,renderer,settings){this.canvas=canvas;this.renderer=renderer;this.settings=settings;this.flags={horizon:false,guides:false,harbor:false,courtyard:false,rings:false};this.last='';}
 draw(){const r=this.renderer,s=this.settings,c=this.canvas,enabled=r.mode==='Live'&&r.method==='Photograph'&&!document.getElementById('lab').classList.contains('presentation'),signature=[c.clientWidth,c.clientHeight,enabled,...calibrationKeys.map(k=>s[k]),...Object.values(this.flags)].join(':');if(signature===this.last)return;this.last=signature;c.width=r.canvas.width;c.height=r.canvas.height;const ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);if(!enabled)return;ctx.lineWidth=1.3;ctx.font='12px system-ui';
 const line=(a,b,color)=>{ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(a[0]*w,a[1]*h);ctx.lineTo(b[0]*w,b[1]*h);ctx.stroke();};
 if(this.flags.horizon){const slope=Math.tan(s.cameraRoll*Math.PI/180)*w/h;line([0,s.cameraHorizon+slope*.5],[1,s.cameraHorizon-slope*.5],'#ffdd91');ctx.fillStyle='#ffdd91';ctx.fillText('Calibrated horizon',12,s.cameraHorizon*h-8);}
 if(this.flags.guides)for(const group of calibrationGuides){const vp=vanishingPoint(group.lines);for(const [a,b] of group.lines){line(a,b,'#ff9eac');line(a,vp,'#ff9eac66');}const x=Math.max(.02,Math.min(.96,vp[0])),y=Math.max(.02,Math.min(.96,vp[1]));ctx.fillStyle='#ff9eac';const label=group.name+' VP'+(x!==vp[0]?' (off-image)':'');ctx.fillText(label,Math.min(x*w,w-ctx.measureText(label).width-12),y*h-8);ctx.beginPath();ctx.arc(x*w,y*h,4,0,Math.PI*2);ctx.strokeStyle='#ff9eac';ctx.stroke();}
 for(const plane of ['harbor','courtyard']){if(!this.flags[plane])continue;const p=planeProjection(s,w/h,plane),color=plane==='harbor'?'#7bdde9':'#ffcb80',project=q=>{const a=transform(p.forward,q);return [a[0],1-a[1]];};
 // Orient diagnostic axes to this plane's own observed line family.
 const vp=vanishingPoint(calibrationGuides[plane==='harbor'?0:1].lines),yaw=Math.atan((vp[0]-.5)*(w/h)*2*Math.tan(s.cameraFov*Math.PI/360)),rotate=q=>[Math.cos(yaw)*q[0]+Math.sin(yaw)*q[1],-Math.sin(yaw)*q[0]+Math.cos(yaw)*q[1]],gridLine=(a,b,color)=>{a=rotate(a);b=rotate(b);if(a[1]<.3&&b[1]<.3)return;if(a[1]<.3){const t=(.3-a[1])/(b[1]-a[1]);a=[a[0]+t*(b[0]-a[0]),.3];}if(b[1]<.3){const t=(.3-b[1])/(a[1]-b[1]);b=[b[0]+t*(a[0]-b[0]),.3];}line(project(a),project(b),color);};
 // Grid is diagnostic only: intentionally crosses objects to expose perspective.
 for(let x=-8;x<=8;x+=.75)gridLine([x,1],[x,24],color+'66');for(let z=1;z<=24;z*=1.3)gridLine([-8,z],[8,z],color+'99');
 if(this.flags.rings){const samples=plane==='harbor'?[[.46,.92],[.66,.84],[.79,.75]]:[[.49,.74],[.38,.69],[.59,.64]];for(const [i,uv]of samples.entries()){const sampler=plane==='harbor'?r.rainParticles.harbor:r.rainParticles.puddle;let closest=Infinity,chosen=uv;for(const index of sampler.indices){const candidate=[(index%sampler.width+.5)/sampler.width,(Math.floor(index/sampler.width)+.5)/sampler.height],distance=(candidate[0]-uv[0])**2+(candidate[1]-uv[1])**2;if(distance<closest){closest=distance;chosen=candidate;}}uv[0]=chosen[0];uv[1]=chosen[1];const center=transform(p.backward,[uv[0],1-uv[1]]);ctx.beginPath();for(let j=0;j<=96;j++){const a=j/96*Math.PI*2,q=project([center[0]+Math.cos(a)*p.unit*p.baseRadius,center[1]+Math.sin(a)*p.unit*p.baseRadius]);j?ctx.lineTo(q[0]*w,q[1]*h):ctx.moveTo(q[0]*w,q[1]*h);}ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=color;ctx.fillText(plane+' '+['near','middle','far'][i],uv[0]*w+8,uv[1]*h-8);ctx.lineWidth=1.3;}}
 }
 }
}
