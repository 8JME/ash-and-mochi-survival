import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLevel} from '../src/level.js';
import {blocked,moveActor} from '../src/collision.js';
import {laneMarkings,rectanglesOverlap,underBridge,drawBridgeDeck,drawGroundRoads,drawBridgeBase,ROAD_STYLE} from '../src/roads.js';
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

test('bridge road surface matches approach width, asphalt and continuous lane paint',()=>{
  const level=createLevel(),bridge=level.overpasses[0];
  const [north,south]=bridge.ramps;
  const roads=level.roads.filter(r=>r.axis==='vertical'&&r.x===bridge.deck.x);
  const segments=[roads[0],north,bridge.deck,south,roads[1]].map(r=>({...r,axis:'vertical'}));
  const full={x:bridge.deck.x,y:0,w:bridge.deck.w,h:level.height,axis:'vertical'};
  const paintedRows=marks=>marks.flatMap(m=>Array.from({length:m.h},(_,i)=>m.y+i));
  assert.deepEqual(paintedRows(segments.flatMap(r=>laneMarkings([r],r))),paintedRows(laneMarkings([full],full)));
  // Inspect actual raster commands on the joins; the road center and both
  // edges of the asphalt must match, without a horizontal end-cap.
  const fills=[];
  const ctx={fillStyle:'',globalAlpha:1,save(){},restore(){},fillRect(x,y,w,h){fills.push({x,y,w,h,color:this.fillStyle});}};
  drawGroundRoads(ctx,roads);
  drawBridgeBase(ctx,bridge);
  drawBridgeDeck(ctx,bridge,[]);
  const colorAt=(x,y)=>fills.findLast(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)?.color;
  for(const y of [689,690,729,730,884,885,924,925]){
    for(const x of [bridge.deck.x+12,bridge.deck.x+24,bridge.deck.x+bridge.deck.w-13]){
      assert.equal(colorAt(x,y),ROAD_STYLE.asphalt,'seam at '+x+','+y);
    }
  }
});

test('solid ramp side boundaries have visible continuous guardrails, with open asphalt mouths',()=>{
  const level=createLevel(),bridge=level.overpasses[0],fills=[];
  const ctx={fillStyle:'',globalAlpha:1,save(){},restore(){},fillRect(x,y,w,h){fills.push({x,y,w,h,color:this.fillStyle});}};
  drawBridgeBase(ctx,bridge);drawBridgeDeck(ctx,bridge,[]);
  const colorAt=(x,y)=>fills.findLast(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)?.color;
  for(const segment of [...bridge.ramps,bridge.deck]){
    for(let y=segment.y;y<segment.y+segment.h;y++){
      for(const x of [segment.x+2,segment.x+segment.w-6]){
        assert.equal(colorAt(x,y),'#c1c4af','missing rail at '+x+','+y);
      }
      for(const x of [segment.x+12,segment.x+segment.w-13]){
        assert.equal(colorAt(x,y),ROAD_STYLE.asphalt,'blocked-looking asphalt at '+x+','+y);
      }
    }
  }
});

test('ramp sides cast visible shadows to their open mouths, independently of deck fade',()=>{
  const level=createLevel(),bridge=level.overpasses[0],fills=[];
  const ctx={fillStyle:'',globalAlpha:1,save(){},restore(){},fillText(){},fillRect(x,y,w,h){fills.push({x,y,w,h,color:this.fillStyle,alpha:this.globalAlpha});}};
  drawBridgeBase(ctx,bridge);
  const colorAt=(x,y)=>fills.findLast(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)?.color;
  for(const ramp of bridge.ramps){
    for(let y=ramp.y;y<ramp.y+ramp.h;y++){
      assert.equal(colorAt(ramp.x-7,y),'#202a2580');
      assert.equal(colorAt(ramp.x+ramp.w+10,y),'#202a25a0');
    }
  }
  drawBridgeDeck(ctx,bridge,[{x:607,y:782}]);
  for(const r of bridge.ramps){
    const rail=fills.findLast(f=>f.x===r.x+2&&f.y===r.y&&f.h===r.h&&f.color==='#c1c4af');
    assert.equal(rail.alpha,1,'ramp must stay opaque even when the deck fades');
  }
});
