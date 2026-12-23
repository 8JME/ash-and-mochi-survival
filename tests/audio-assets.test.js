import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {AUDIO_ASSETS} from '../src/audio-assets.js';
import {audioSnapshot,audioEvents} from '../src/audio.js';
import {GameState} from '../src/game-state.js';

test('every audio mapping points to a supported file and the four cat clips differ',async()=>{
  const hashes=new Set();
  for(const [key,asset] of Object.entries(AUDIO_ASSETS)){
    const b=await fs.readFile(new URL('../'+asset.src,import.meta.url));
    const extension=asset.src.split('.').at(-1).toLowerCase();
    assert.ok(['wav','mp3','ogg','m4a','aac','flac'].includes(extension),key);
    assert.ok(b.length>44,key);
    if(extension==='wav'){
      assert.equal(b.toString('ascii',0,4),'RIFF',key);
      assert.equal(b.toString('ascii',8,12),'WAVE',key);
    }
    // Different sample rates, durations and formats are deliberately supported.
    if(asset.group==='voice')hashes.add(createHash('sha256').update(b).digest('hex'));
  }
  assert.equal(hashes.size,4,'all four meows differ');
});
test('actual collector determines correct treat and powerup voice, even when companion',()=>{
  for(const [index,catName] of [[0,'ash'],[1,'mochi']]){
    for(const kind of ['treat','score','health']){
      const state=new GameState();state.zombies=[];
      const item=state.pickups.find(p=>p.kind===kind);
      if(kind==='health')state.cats[index].health=60;
      state.cats[index].x=item.x;state.cats[index].y=item.y;
      state.cats[1-index].x=20;state.cats[1-index].y=20;
      state.active=1-index; // Collecting cat is specifically not controlled.
      const before=audioSnapshot(state);
      state.update({dx:0,dy:0,sprint:false},0);
      assert.equal(item.collectedBy,catName==='ash'?'Ash':'Mochi');
      const expected=catName+(kind==='treat'?'Treat':'Powerup');
      assert.ok(audioEvents(before,state).includes(expected));
      assert.deepEqual(audioEvents(audioSnapshot(state),state),[]);
    }
  }
});
test('audio mapping exposes separate music, effects and voices with no remote URLs',()=>{
  assert.equal(AUDIO_ASSETS.music.loop,true);
  assert.ok(Object.values(AUDIO_ASSETS).every(a=>a.src.startsWith('assets/audio/')));
  assert.deepEqual([...new Set(Object.values(AUDIO_ASSETS).map(a=>a.group))].sort(),['effects','music','voice']);
});
