// Focused closure checks reuse the final task-owned headless capture harnesses.
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),assert=require('node:assert/strict');
for(const name of ['validate','targeted','depth-probe','background-regression','combined'])execFileSync(process.execPath,[`evidence/boat-rain-correction/${name}.cjs`],{stdio:'inherit'});
const a=JSON.parse(fs.readFileSync('evidence/boat-rain-correction/validation.json'));
assert.equal(a.scenarios.length,20);assert.deepEqual(a.errors,[]);assert(!a.failure);
assert(a.scenarios.every(x=>x.glError===0));assert(a.regression.bindings.every(x=>x.current));assert(Object.values(a.regression.ghosts).every(x=>x===0));assert(Object.values(a.regression.events).every(x=>x.hidden===0));
const moving=a.scenarios.filter(x=>x.active);assert.equal(moving.length,16);assert(moving.every(x=>x.metrics.water===0&&x.metrics.puddle===0&&x.metrics.attached>0&&x.metrics.maxCenterError<1e-6));
console.log('PASS 20 final rain/motion states, depth consumption, spray visibility, hull exclusion, night wetness, exact background preservation and 24 moving-character combinations');
