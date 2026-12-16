// Day is the legacy Overcast key: retain saved settings and existing render gates.
export const timePresetOptions=[['Day','Overcast'],['Sunny','Sunny'],['Golden Hour','Golden Hour'],['Night','Night']];
export const photographicPresets={Sunny:'sunny','Golden Hour':'golden_hour'};
// Incident-light tuning only. Existing character materials and controls stay intact.
export const characterTimeIllumination={Sunny:{ambient:1.12,sky:[.84,.91,1],ground:[.48,.44,.35],sun:1.12,temperature:6000,elevation:48},'Golden Hour':{ambient:.92,sky:[.96,.82,.68],ground:[.51,.40,.28],sun:.88,temperature:4300,elevation:24}};
