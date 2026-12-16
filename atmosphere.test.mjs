import assert from 'node:assert/strict';
import {fogAmount,fogColorRGB} from './src/atmosphere.js';
const fog=d=>fogAmount(d,1.1,.3,1.8);
assert.equal(fog(1),0);assert.equal(fog(.8),0);assert.ok(fog(.2)>fog(.5));assert.ok(fog(.5)>0);
console.log('PASS atmospheric white-near/black-far polarity and clear foreground');
for(let i=0;i<=100;i++){const d=i/100,a=fog(d);assert.ok(a>=0&&a<=1);assert.equal(fogAmount(d,0,.3,1.8),0);if(i)assert.ok(a<=fog((i-1)/100)+1e-12);}
console.log('PASS bounded monotonic attenuation and exact zero-density bypass');
assert.ok(fogAmount(.7,1.1,.3,1.8)<1e-12);assert.ok(fogAmount(.7-1e-5,1.1,.3,1.8)<1e-8);
assert.ok(fogAmount(.3,2,.3,1.8)>fogAmount(.3,1,.3,1.8));
assert.ok(fogAmount(.3,1,.5,1.8)<fogAmount(.3,1,.2,1.8));
assert.ok(fogAmount(.3,1,.3,3)<fogAmount(.3,1,.3,1));
console.log('PASS smooth onset and independently adjustable density, start and falloff');
assert.deepEqual(fogColorRGB('#c5cdd0'),[197/255,205/255,208/255]);
console.log('PASS photographic fog-color normalization');
