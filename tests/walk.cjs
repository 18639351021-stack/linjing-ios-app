const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const api = {};
new Function('module',buildSync({entryPoints:['src/lib/walk.ts'],bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text)(api);
const { Walk,vector } = api.exports;
let t=100000;
function send(w,x,speed,accuracy=4,course=null) {
  t+=1000;
  return w.add({lat:0,lng:x/111319.49,accuracy,speed,time:t,course},t);
}
function anchor(w,x=0) {
  for(let i=0;i<3;i++) send(w,x,0);
  assert(w.point);
}
for(const length of [3,5,10,30,50]) {
  const w=new Walk();
  anchor(w);
  for(let i=1;i<=length;i++)send(w,i,1,4,90);
  for(let i=0;i<3;i++)send(w,length,0);
  assert.equal(w.meters,length);
  assert.equal(w.heading,90);
  assert(Math.abs(vector(w.start,w.point).meters-length)<0.01);
  for(let i=1;i<=length;i++)send(w,length-i,1,4,270);
  for(let i=0;i<3;i++)send(w,0,0);
  assert.equal(w.meters,length*2);
  assert.equal(w.heading,270);
  assert(vector(w.start,w.point).meters<0.01);
}
const w=new Walk();
anchor(w);
for(let i=0;i<60;i++)send(w,Math.sin(i)*3,i===10?2:0);
assert.equal(w.meters,0);
assert.equal(send(w,300,1),'jump');
assert.equal(send(w,3,1,15),'weak');
anchor(w,50);
assert.equal(w.meters,0);
w.pause();
anchor(w,90);
assert.equal(w.meters,0);
for(let i=1;i<=12;i++)send(w,90+i,null,3);
assert(w.meters>8 && w.meters<=12);
const before=w.meters;
t+=10000;
anchor(w,200);
assert.equal(w.meters,before);
assert.equal(w.add({time:t,lat:0,lng:0,accuracy:3},t),'ignore');
console.log('Walking distance, return, drift, gaps, poor fixes, pause and speed fallback passed');
const fallback=new Walk();
anchor(fallback);
for(const x of [1,2,3,4,5,5,5,5]) send(fallback,x,null,3);
assert(Math.abs(fallback.meters-5)<0.01);
