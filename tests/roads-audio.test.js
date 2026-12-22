import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLevel} from '../src/level.js';
import {blocked,moveActor} from '../src/collision.js';
import {laneMarkings,rectanglesOverlap,underBridge,drawBridgeDeck} from '../src/roads.js';
import {GameState} from '../src/game-state.js';
import {audioSnapshot,audioEvents,GameAudio} from '../src/audio.js';

test('lane markings stop at all same-level perpendicular intersections',()=>{
  const level=createLevel();
  for(const road of level.roads){
    for(const mark of laneMarkings(level.roads,road)){
      assert.ok(!level.roads.some(r=>r.axis!==road.axis&&rectanglesOverlap(mark,r)));
    }
  }
  const lower=level.roads.find(r=>r.y===752 && r.axis==='horizontal');
  const d=level.overpasses[0].deck;
  assert.ok(laneMarkings(level.roads,lower).some(m=>rectanglesOverlap(m,d)),'Ground lane continues under bridge');
});

test('overpass deck is not a collision wall; bridge supports and ramps are solid',()=>{
  const level=createLevel(),bridge=level.overpasses[0];
  const y=782, actor={x:540,y,dir:2};
  assert.equal(underBridge({x:607,y},bridge),true);
  for(let x=540;x<=682;x+=2)assert.equal(blocked(level,x,y),false,'x='+x);
  for(let i=0;i<40;i++)moveActor(level,actor,1,0,90,.05);
  assert.ok(actor.x>bridge.deck.x+bridge.deck.w);
  for(const obstacle of [...bridge.ramps,...bridge.piers]){
    assert.equal(blocked(level,obstacle.x+obstacle.w/2,obstacle.y+obstacle.h/2),true);
  }
});

test('foreground deck becomes translucent for either cat underneath',()=>{
  const bridge=createLevel().overpasses[0],alphas=[];
  const context=new Proxy({},{
    set(target,key,value){if(key==='globalAlpha')alphas.push(value);target[key]=value;return true;},
    get:()=>()=>{}
  });
  drawBridgeDeck(context,bridge,[{x:100,y:100}]);assert.equal(alphas.at(-1),1);
  drawBridgeDeck(context,bridge,[{x:100,y:100},{x:607,y:782}]);assert.equal(alphas.at(-1),.23);
});

test('audio events fire once for gameplay transitions, including pickups and damage',()=>{
  const game=new GameState(),before=audioSnapshot(game);
  game.elapsed=1;game.score=100;game.cats[0].health=88;game.active=1;
  game.pickups.find(p=>p.kind==='health').collected=true;
  game.zombies[0].alerted=true;
  assert.deepEqual(audioEvents(before,game),['switch','pickup','hurt','heal','alert']);
  assert.deepEqual(audioEvents(audioSnapshot(game),game),[]);
  const ready=audioSnapshot(game);game.status='won';assert.deepEqual(audioEvents(ready,game),['won']);
  game.reset();assert.deepEqual(audioEvents(ready,game),[]);
});

test('audio service never requires browser audio to update game state',()=>{
  const a=new GameAudio(),s=new GameState();
  assert.equal(a.ready(),false);a.update(s);a.setEnabled(false);a.setVolume(.2);
  s.score=100;a.update(s);a.reset();
  assert.equal(a.enabled,false);assert.equal(a.volume,.2);assert.equal(a.previous,null);
});

test('audio footstep cadence and alert cooldown avoid repeated sounds each frame',()=>{
  const a=new GameAudio(),g=new GameState(),heard=[];
  a.ready=()=>true;a.play=e=>heard.push(e);g.leader.mode='walk';
  a.update(g);g.elapsed=.1;a.update(g);g.elapsed=.25;a.update(g);
  assert.deepEqual(heard,['step','step']);
  g.zombies[0].alerted=true;g.elapsed=.3;a.update(g);
  g.zombies[1].alerted=true;g.elapsed=.4;a.update(g);
  assert.equal(heard.filter(e=>e==='alert').length,1);
});

test('file-backed audio graph starts loops once, supports volume buses and mute',async()=>{
  const oldAudio=globalThis.AudioContext,oldFetch=globalThis.fetch,starts=[],stops=[];
  const parameter=()=>({value:0,setTargetAtTime(v){this.value=v}});
  const node=()=>({gain:parameter(),connect(dest){return dest;},start(){starts.push(this.loop)},stop(time){stops.push(time)},disconnect(){}});
  globalThis.AudioContext=class {
    constructor(){this.state='running';this.currentTime=0;this.destination=node()}
    createGain(){return node()}createBufferSource(){return node()}
    async decodeAudioData(){return {duration:1}}
  };
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});
  try{
    const sound=new GameAudio();assert.equal(sound.context,null);
    await sound.unlock();assert.ok(sound.ready());assert.equal(starts.length,1);
    assert.deepEqual(Object.keys(sound.sources),['titleMusic']);
    await sound.unlock();assert.equal(starts.length,1);
    sound.setScene('gameplay');assert.deepEqual(Object.keys(sound.sources).sort(),['ambience','music']);
    assert.equal(starts.length,3);assert.equal(stops.length,1);
    sound.setScene('gameplay');assert.equal(starts.length,3);
    sound.play('pickup');assert.equal(starts.length,4);
    sound.setScene('title');assert.deepEqual(Object.keys(sound.sources),['titleMusic']);
    assert.equal(starts.length,5);assert.equal(stops.length,3);
    sound.setVolume(.25);assert.equal(sound.master.gain.value,.25);
    sound.setGroupVolume('music',.2);assert.equal(sound.buses.music.gain.value,.2);
    assert.equal(sound.buses.voice.gain.value,.85);
    sound.setEnabled(false);assert.equal(sound.master.gain.value,0);
    const n=starts.length;sound.play('hurt');assert.equal(starts.length,n);
  }finally{globalThis.AudioContext=oldAudio;globalThis.fetch=oldFetch;}
});
