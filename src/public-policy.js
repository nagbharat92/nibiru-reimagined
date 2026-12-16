// Public release defaults only. Developer controls and authored photographs stay intact.
export const publicWeatherOverrides=Object.freeze({rainEnabled:false,rainFallEnabled:false,rainHarborEnabled:false,rainPuddleEnabled:false,rainSpatterEnabled:false,rainBoatSpatterEnabled:false,rainWetnessEnabled:false,rainDiagnostic:0,fogEnabled:false,groundMistEnabled:false,atmosphereMovementEnabled:false});
export function disablePublicWeather(settings){Object.assign(settings,publicWeatherOverrides);}
