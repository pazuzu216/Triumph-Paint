import assert from 'node:assert/strict';
import {decodeDelta} from './_script/fileformats/animDelta.js';
const delta=(op,bytes,bits=0)=>{
 const row=[Array(32).fill(0),Array(32).fill(0)];
 decodeDelta(Uint8Array.from(bytes),{compression:op,bits},[row],32,2,2);
 return row.map(r=>r.map((b,i)=>b?i:-1).filter(i=>i>=0));
};
const table=(size,offset)=>[0,0,0,offset,...Array(size-4).fill(0)];
assert.deepEqual(delta(1,[128,0,0,0,64,0,0,0]),[[0],[1]]);
assert.deepEqual(delta(2,[...table(32,32),0,1,64,0,0,0,255,255]),[[],[1]]);
assert.deepEqual(delta(3,[...table(32,32),255,254,0,2,128,0,64,0,255,255]),[[0,17],[]]);
assert.deepEqual(delta(4,[...table(32,32),...table(32,33),128,0,0,0,255,254,255,255],24),[[0],[0]]);
for(const op of [5,6])assert.deepEqual(delta(op,[...table(32,32),1,130,128,64,0,0,0]),[[0],[1]]);
assert.deepEqual(delta(7,[...table(32,68),...table(32,64),128,0,64,0,1,130,0]),[[0],[1]]);
for(const op of [1,2,3,4,5,6,7,74])assert.throws(()=>delta(op,[0]),/ANIM/);
console.log('ANIM 1-7 plane fixtures and invalid chunks passed');
