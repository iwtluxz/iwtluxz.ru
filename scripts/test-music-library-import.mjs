import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const window={};vm.runInNewContext(await readFile(new URL('../music-library.js',import.meta.url),'utf8'),{window});
const {importedTrack}=window.IwtxzMusicLibrary;
const old={id:'old',source:'https://example.com/old',title:'old'}, fresh={id:'new',source:'https://example.com/new',title:'new'};
test('pending import never returns old unrelated audio',()=>{
 assert.equal(importedTrack({tracks:[old]},{jobId:'job'},fresh.source,new Set(['old'])),null);
 assert.equal(importedTrack({tracks:[old,fresh]},{trackId:'old'},fresh.source,new Set(['old'])),null);
 assert.equal(importedTrack({tracks:[old,fresh]},{jobId:'job'},fresh.source,new Set(['old'])),fresh);
 assert.equal(importedTrack({tracks:[old,fresh],jobs:[{id:'job',state:'ready',track_id:'new'}]},{jobId:'job'},fresh.source,new Set(['old'])),fresh);
});
test('explicit same-source existing track can be reused',()=>{
 assert.equal(importedTrack({tracks:[old]},{trackId:'old'},old.source,new Set(['old'])),old);
});
