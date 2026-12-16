import {AmbientLight,DirectionalLight} from 'three';
/** Optional shared 3D lighting adapter. Harbor may supply its own lighting instead. */
export class CharacterLighting{
 constructor(scene){this.ambient=new AmbientLight(0xdfe5ed,1);this.sun=new DirectionalLight(0xfff3df,2.6);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:35});this.sun.shadow.bias=-.0002;this.sun.shadow.normalBias=.015;this.sun.shadow.camera.updateProjectionMatrix();scene.add(this.ambient,this.sun,this.sun.target);}
 update(settings,position){const a=settings.lightDirection*Math.PI/180;this.sun.position.set(position.x+Math.sin(a)*7,position.y+9,position.z+Math.cos(a)*7);this.sun.target.position.copy(position);this.sun.target.updateMatrixWorld();this.sun.intensity=settings.lightIntensity;this.ambient.intensity=settings.ambientIntensity;this.sun.castShadow=settings.groundShadow;}
 dispose(){this.sun.dispose();this.sun.removeFromParent();this.sun.target.removeFromParent();this.ambient.removeFromParent();}
}
