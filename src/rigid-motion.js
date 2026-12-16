// Lightweight rigid photographic motion: pixel-space affine transforms and
// independent bounded procedural channels. No deformation or accumulated drift.
export const rigidDefaults={boatMotionEnabled:true,boatRockingAmplitude:1,boatRockingSpeed:.11,boatBobbingAmplitude:2,boatBobbingSpeed:.17,boatDriftAmplitude:2,boatDriftSpeed:.073,boatMotionIrregularity:.61,boatObjectDepth:0,boatPivotX:.91,boatPivotY:.96,cameraZoom:1.03,boatReflectionStrength:.35};
const tau=Math.PI*2;
export function channelAt(time,speed,irregularity,seed){if(speed<=0)return 0;const phase=time*speed*tau,warp=irregularity*(.31*Math.sin(time*.137+seed)-.17*Math.cos(time*.071+seed*1.7));const amplitude=1-irregularity*.22+irregularity*.22*Math.sin(time*.113+seed*.7);return Math.sin(phase+seed+warp)*amplitude;}
export function authoredPose(time,s){return {x:s.boatDriftAmplitude*channelAt(time,s.boatDriftSpeed,s.boatMotionIrregularity,2.31),y:s.boatBobbingAmplitude*channelAt(time,s.boatBobbingSpeed,s.boatMotionIrregularity,5.13),angle:s.boatRockingAmplitude*channelAt(time,s.boatRockingSpeed,s.boatMotionIrregularity,.81)};}
export function rigidAffine(pose,pivot){const a=pose.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[x,y]=pivot;return [c,s,-s,c,x+pose.x-c*x+s*y,y+pose.y-s*x-c*y];}
export function invertAffine([a,b,c,d,e,f]){const determinant=a*d-b*c;return [d/determinant,-b/determinant,-c/determinant,a/determinant,(c*f-d*e)/determinant,(b*e-a*f)/determinant];}
export function affinePoint(m,[x,y]){return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
export function affineGL(m){return new Float32Array([m[0],m[1],0,m[2],m[3],0,m[4],m[5],1]);}
export function viewportBounds(zoom,width=1344,height=756){return [(1-1/zoom)*width/2,(1-1/zoom)*height/2,(1+1/zoom)*width/2,(1+1/zoom)*height/2];}
export function clippedSafety(m,zoom,bounds=[1036,206,1344,756],width=1344,height=756){const v=viewportBounds(zoom,width,height),right=[[width,bounds[1]],[width,height]].map(p=>affinePoint(m,p)),bottom=[[bounds[0],height],[width,height]].map(p=>affinePoint(m,p));return {rightMargin:Math.min(...right.map(p=>p[0]))-v[2],bottomMargin:Math.min(...bottom.map(p=>p[1]))-v[3],safe:Math.min(...right.map(p=>p[0]))>=v[2]&&Math.min(...bottom.map(p=>p[1]))>=v[3],right,bottom,viewport:v};}
export class RigidPhotographicObject{
 constructor({image=null,position=[0,0],pivot=[0,0],depth=.07}={}){this.image=image;this.position=position;this.pivot=pivot;this.depth=depth;this.time=0;this.paused=false;this.pose={x:0,y:0,angle:0};this.enabled=true;}
 advance(dt,settings,neutral=false){if(this.paused||!this.enabled)return;dt=Math.max(0,Math.min(.1,dt));this.time+=dt;const desired=neutral?{x:0,y:0,angle:0}:authoredPose(this.time,settings),blend=1-Math.exp(-dt/.25);for(const key of ['x','y','angle'])this.pose[key]+=(desired[key]-this.pose[key])*blend;}
 get matrix(){return rigidAffine({x:this.pose.x+this.position[0],y:this.pose.y+this.position[1],angle:this.pose.angle},this.pivot);}
}
