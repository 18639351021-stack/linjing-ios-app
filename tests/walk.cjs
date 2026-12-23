const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const api = {};
new Function('module',buildSync({entryPoints:['src/lib/walk.ts'],bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text)(api);
const {Track,Steps,calibrate} = api.exports;
for(const end of [3,5,10,30,50]) {
  const track = new Track();
  let t=0;
  const push=x=>track.push({x,z:0.004*Math.sin(t),t:t+=50,ok:true});
  for(let i=0;i<20;i++)push(0);
  assert(track.start());
  for(let i=1;i<=end*20;i++)push(i/20);
  for(let i=0;i<20;i++)push(end);
  assert(track.stable && Math.abs(track.straight-end)<0.01);
  for(let i=end*20;i>=0;i--)push(i/20);
  for(let i=0;i<20;i++)push(0);
  assert(track.straight<0.01 && Math.abs(track.path-end*2)<0.22);
  const before=track.path;
  assert(!push(9));
  assert.equal(before,track.path);
  assert(!track.push({ok:false,t:t+50}));
}
for(const hz of [1.25,1.8,2.2]){
 const s=new Steps();
 for(let t=25;t<=5000;t+=25)s.push({a:9.81+0.18*Math.sin(t),t});
 assert.equal(s.count,0);
 for(let t=0;t<20000/hz;t+=25)s.push({a:9.81-2*Math.sin(2*Math.PI*t*hz/1000),t:t+5025});
 assert.equal(s.count,20);
}
assert.equal(calibrate(10,14),10/14);
assert.equal(calibrate(10,0),null);
assert.equal(calibrate(10,5.1),null);
console.log('PASS horizontal displacement, return route, jump, instability, step detection and calibration');