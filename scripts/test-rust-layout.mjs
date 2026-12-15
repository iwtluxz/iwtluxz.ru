import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const code = readFileSync(new URL('../media-catalog.js',import.meta.url),'utf8');
const bytes = Buffer.from(code.match(/atob\('([^']+)'\)/)[1],'base64');
const {instance:{exports:engine}} = await WebAssembly.instantiate(bytes);
test('Rust placement matches shortest-column layout on mobile and desktop',()=>{
  for (const cols of [2,3,7,64]) for (const n of [0,1,36,72,8192]) {
    const data=new Float64Array(engine.memory.buffer,engine.buffer(),2*n);
    const ends = Array(cols).fill(0);
    const expected=[];
    for (let i=0;i<n;i++) {
      data[2*i] = 50+(i*37)%199;
      const col=ends.indexOf(Math.min(...ends));
      expected.push(col*263.25,ends[col]);
      ends[col]+=data[2*i]+10;
    }
    assert.equal(engine.layout(n,cols,263.25,10),Math.max(0,Math.max(...ends)-10));
    assert.deepEqual([...data],expected);
  }
  assert.equal(engine.layout(8193,2,200,10),-1);
});
