import {Vector3} from 'three';
import {CharacterAppearance} from './appearance.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createProceduralHuman} from 'three-procedural-locomotion';
import {characterCatalog,characterDefaults,locomotionConfig} from './config.js';
import {rocketboxMapping,normalizeCharacter,prepareAppearance,disposeModel} from './rocketbox.js';
/** Scene-independent owner. The procedural library alone owns root displacement and bone posing. */
export class CharacterSystem{
 constructor({parent,ground,settings={...characterDefaults},onStatus=()=>{}}){this.parent=parent;this.ground=ground;this.settings=settings;this.onStatus=onStatus;this.loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);this.generation=0;this.loadMs=0;this.updateMs=0;}
 async load(id=this.settings.character,{preservePosition=true}={}){const token=++this.generation,record=characterCatalog.find(x=>x.id===id);if(!record)throw Error('Unknown character: '+id);this.onStatus('Loading '+record.name+'…');const start=performance.now();let model;try{model=(await this.loader.loadAsync(record.url)).scene;if(token!==this.generation){disposeModel(model);return false;}const position=preservePosition&&this.human?this.human.position.clone():new Vector3();this.size=normalizeCharacter(model,this.settings.height);prepareAppearance(model);model.position.copy(position);this.parent.add(model);this.parent.updateMatrixWorld(true);const human=createProceduralHuman({model,mapping:rocketboxMapping,ground:this.ground,forward:new Vector3(0,0,1),speedScale:'off',config:locomotionConfig(this.settings)});this.appearance?.dispose();if(this.model)disposeModel(this.model);this.model=model;this.human=human;this.appearance=new CharacterAppearance(model,id);const variant=localStorage.getItem('nibiru-appearance:'+id);if(variant&&variant!=='Original'){try{await this.appearance.select(variant);}catch(error){this.appearance.reset();localStorage.setItem('nibiru-appearance:'+id,'Original');this.onStatus('Saved appearance unavailable: '+error.message);}}if(token!==this.generation)return false;this.settings.character=id;this.settings.appearanceVariant=localStorage.getItem('nibiru-appearance:'+id)||'Original';this.loadMs=performance.now()-start;this.onStatus(human.warnings.length?human.warnings.join(' · '):record.name+' · ready');return true;}catch(error){if(model)disposeModel(model);this.onStatus('Character load failed: '+error.message);throw error;}}
 applySettings(){this.human?.setConfig(locomotionConfig(this.settings));}
 update(dt){if(!this.human)return;const t=performance.now();this.human.update(dt);this.updateMs=performance.now()-t;}
 moveTo(point,{run=false}={}){this.human?.moveTo(point,{run});}
 steer(direction,run=false){const h=this.human;if(!h)return;const current=h.locomotion.body.state.forward;const turn=Math.atan2(new Vector3().crossVectors(current,direction).y,current.dot(direction));h.targetHeading=h.heading+turn;h.targetSpeed=run?this.settings.runSpeed:this.settings.walkSpeed;}
 turn(angle){if(this.human){this.human.targetSpeed=0;this.human.targetHeading=this.human.heading+angle;}}
 stop(){this.human?.stop();}
 reset(position=new Vector3()){if(!this.model)return;this.model.position.copy(position);this.model.updateMatrixWorld(true);this.human.reset();}
 dispose(){this.generation++;this.appearance?.dispose();if(this.model)disposeModel(this.model);this.model=null;this.human=null;}
}
