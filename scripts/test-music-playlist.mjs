import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../music-playlist.js',import.meta.url),'utf8');
const window={};vm.runInNewContext(source,{window,URL});
const api=window.IwtxzMusicPlaylist;
const track=(n)=>({url:'https://example.com/'+n+'.mp3',title:'Track '+n,cover:''});
test('playlist preserves order, deduplicates and rejects unsafe media',()=>{
  const rows=api.normalize([track(2),track(1),track(2),{url:'javascript:alert(1)'},...Array.from({length:40},(_,i)=>track(i+3))]);
  assert.equal(rows.length,30);assert.equal(rows[0].title,'Track 2');assert.equal(rows[1].title,'Track 1');
});
test('playlist reordering does not mutate the source',()=>{
  const rows=[track(1),track(2),track(3)];const moved=api.move(rows,2,0);
  assert.equal(moved[0].title,'Track 3');assert.equal(rows[0].title,'Track 1');
});
test('queue advances and repeats only when enabled',()=>{
  assert.equal(api.nextIndex(0,3,1,false),1);assert.equal(api.nextIndex(2,3,1,false),-1);
  assert.equal(api.nextIndex(2,3,1,true),0);assert.equal(api.nextIndex(0,3,-1,true),2);
});

test('playback uses the existing buttons without creating a public playlist menu',()=>{
  const make=()=>({disabled:true,handlers:{},addEventListener(name,fn){this.handlers[name]=fn;},setAttribute(){}});
  const previous=make(),next=make(),audio=make(),played=[];
  const root={querySelector(q){return q.includes('previous')?previous:next;},classList:{toggle(){}}};
  const player=api.createPlayback({root,audio,onSelect:t=>played.push(t.title)});
  const site={owner:'test',musicPlaylist:[track(1),track(2)],musicLoop:false};
  assert.equal(player.configure(site).title,'Track 1');
  assert.equal(previous.disabled,true);assert.equal(next.disabled,false);
  next.handlers.click();assert.equal(played[0],'Track 2');assert.equal(next.disabled,true);
  previous.handlers.click();assert.equal(played[1],'Track 1');
  audio.handlers.ended();assert.equal(played[2],'Track 2');
  audio.handlers.ended();assert.equal(played.length,3);
  player.configure({...site,musicPlaylist:[]});assert.equal(previous.disabled,true);assert.equal(next.disabled,true);
});

test('rename edits only the chosen title, keeping media and order intact',()=>{
  const rows=[track(1),{...track(2),cover:'https://example.com/art.png'}];
  const changed=api.rename(rows,rows[1].url,'  Новое название  ');
  assert.equal(changed[1].title,'Новое название');
  assert.equal(changed[1].url,rows[1].url);
  assert.equal(changed[1].cover,rows[1].cover);
  assert.equal(changed[0].title,rows[0].title);
  assert.equal(rows[1].title,'Track 2');
  assert.equal(api.rename(rows,rows[1].url,'   '),rows);
  assert.equal(api.rename(rows,rows[1].url,'x'.repeat(120))[1].title.length,100);
});
test('editing title metadata does not reset current track index',()=>{
  const make=()=>({addEventListener(){},setAttribute(){}});
  const audio=make(),root={querySelector(){return make();},classList:{toggle(){}}};
  const player=api.createPlayback({root,audio,onSelect(){}});
  const site={owner:'test',musicPlaylist:[track(1),track(2)],musicLoop:true};
  player.configure(site);player.step(1,true);
  const updated=api.rename(site.musicPlaylist,track(2).url,'Renamed');
  assert.equal(player.configure({...site,musicPlaylist:updated}).title,'Renamed');
  assert.equal(player.active().url,track(2).url);
});

test('tracks inherit the shared cover, explicit artwork stays independent',()=>{
  const common='https://example.com/common.png', custom='https://example.com/own.png';
  const rows=[track(1),{...track(2),cover:custom},track(3)];
  const make=()=>({addEventListener(){},setAttribute(){}});
  const selections=[],player=api.createPlayback({root:{querySelector(){return make();},classList:{toggle(){}}},audio:make(),onSelect:t=>selections.push(t.cover)});
  const site={owner:'test',musicPlaylist:rows,musicCover:common};
  assert.equal(player.configure(site).cover,common);
  player.step(1,true);player.step(1,true);
  assert.equal(selections[0],custom);assert.equal(selections[1],common);
  const changed=api.setTrackCover(rows,rows[1].url,'');
  assert.equal(changed[1].cover,'');assert.equal(rows[1].cover,custom);
  assert.equal(changed[1].url,rows[1].url);assert.equal(changed[1].title,rows[1].title);
  assert.equal(api.resolveCover(changed[1],common).cover,common);
  assert.equal(api.setTrackCover(rows,rows[0].url,'javascript:alert(1)'),rows);
  assert.equal(api.resolveCover(track(1),'').cover,'');
  assert.equal(player.configure({...site,musicCover:custom}).cover,custom);
  assert.equal(player.active().url,rows[2].url);
});
