// One photographic spatial-unit conversion. Geometry and photographic cameras stay unchanged.
export const sceneScaleDefaults={sceneUnitsPerMeter:.6,sceneActorRadiusMeters:.05/.45,sceneBoxHeightMeters:.14/.45,sceneBoxSpeedMeters:.55/.45,sceneReferenceHeight:1.78,sceneReferenceShape:'Human silhouette',sceneReferenceOpacity:.65,sceneReferenceMeasurements:true,sceneCalibrationReferences:'[]',sceneCalibrationMeasurements:'[]',sceneGridSpacing:1,sceneGridOpacity:.35,sceneGridLabels:false};
export const sceneUnits=s=>Math.max(.01,Number(s.sceneUnitsPerMeter)||sceneScaleDefaults.sceneUnitsPerMeter);
export const metersToScene=(m,s)=>m*sceneUnits(s);
export const sceneToMeters=(v,s)=>v/sceneUnits(s);
export const effectiveActorRadius=s=>s.sceneUnitsPerMeter!==undefined?metersToScene(s.sceneActorRadiusMeters??(.05/.45),s)/(s.spatialScale||1):s.spatialRadius/(s.spatialScale||1);
export function impliedScale(a,b,assigned){const d=Math.hypot(...a.map((v,i)=>v-b[i]));return assigned>0&&d>1e-8?d/assigned:null;}
export function combinedScale(rows){const valid=rows.filter(r=>r.assigned>0&&r.distance>1e-8);if(!valid.length)return null;return valid.reduce((n,r)=>n+r.assigned*r.distance,0)/valid.reduce((n,r)=>n+r.assigned*r.assigned,0);}
export function validPoint(p){return Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);}
