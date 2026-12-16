import {characterDefaults,characterCatalog} from './config.js';
const key='nibiru-shared-character-v1';
export function readSharedCharacterSettings(){try{const saved=JSON.parse(localStorage.getItem(key)||'{}'),out={};for(const [k,v] of Object.entries(saved)){if(!(k in characterDefaults)||k==='appearanceVariant')continue;if(k==='character'?characterCatalog.some(c=>c.id===v):typeof v==='number'&&Number.isFinite(v))out[k]=v;}return out;}catch{return {};}}
export function saveSharedCharacterSettings(settings){const out=Object.fromEntries(Object.keys(characterDefaults).filter(k=>k!=='appearanceVariant').map(k=>[k,settings[k]]));localStorage.setItem(key,JSON.stringify(out));}
export function isSharedCharacterSetting(key){return key in characterDefaults&&key!=='appearanceVariant';}
