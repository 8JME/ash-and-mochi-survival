import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLevel} from '../src/level.js';
import {moveActor,clearSight,blocked} from '../src/collision.js';
import {updateCompanion,updateZombie} from '../src/actors.js';
import {GameState} from '../src/game-state.js';
import {underBridge} from '../src/roads.js';
import {validHealthSpawn,findHealthSpawn} from '../src/pickups.js';
import {audioSnapshot,audioEvents} from '../src/audio.js';

const idle={dx:0,dy:0,sprint:false};
const tick=(g,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)g.update(idle,.05);};
const move=(level,actor,dx,dy,frames)=>{for(let i=0;i<frames;i++)moveActor(level,actor,dx,dy,90,.05);};
const seeded=()=>{let seed=374;return ()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);};

test('bridge is accessible at both ramps, exits to ground and blocks lateral falls',()=>{
  const level=createLevel(),bridge=level.overpasses[0];
  for(const [start,dy] of [[650,1],[950,-1]]){
    const a={x:607,y:start,dir:0};
    move(level,a,0,dy,35);
    assert.equal(a.bridgeId,bridge.id);assert.equal(underBridge(a,bridge),false);
    const y=a.y;
    move(level,a,1,0,30);
    assert.equal(a.bridgeId,bridge.id);assert.ok(a.x<=bridge.deck.x+bridge.deck.w-12);assert.equal(a.y,y);
    move(level,a,0,dy,90);
    assert.equal(a.bridgeId,null);
    assert.ok(dy>0?a.y>925:a.y<690);
  }
  const side={x:530,y:705,dir:2};
  move(level,side,1,0,30);
  assert.ok(side.x<=540);assert.equal(side.bridgeId,null);
});

test('both cats can travel on and under the bridge at identical coordinates without interaction',()=>{
  const level=createLevel(),bridge=level.overpasses[0];
  const raised={x:607,y:805,bridgeId:bridge.id,health:100,life:'active'};
  const ground={x:607,y:805,health:100,life:'active'};
  assert.equal(underBridge(ground,bridge),true);
  assert.equal(clearSight(level,raised,ground),false);
  const z={...ground,home:{x:607,y:805},clock:0,cooldown:0,phase:0};
  updateZombie(level,z,[raised],.05);assert.equal(raised.health,100);assert.equal(z.alerted,false);
  const elevated={...raised,home:{...raised},clock:0,cooldown:0,phase:0};
  updateZombie(level,elevated,[raised],.05);assert.equal(raised.health,88);
  const a={x:545,y:805,dir:2};move(level,a,1,0,36);
  assert.ok(a.x>664);assert.equal(a.bridgeId,null);
});

test('companion finds a legal ramp even if starting underneath or beside the overpass',()=>{
  const level=createLevel(),bridgeId=level.overpasses[0].id;
  for(const start of [{x:607,y:650},{x:607,y:950},{x:680,y:810},{x:607,y:810}]){
    const cat={...start,walk:78,sprint:141,stamina:100};
    const leader={x:607,y:805,bridgeId};
    for(let i=0;i<500;i++)updateCompanion(level,cat,leader,[],.05);
    assert.equal(cat.bridgeId,bridgeId,JSON.stringify(start));
    assert.ok(Math.hypot(cat.x-leader.x,cat.y-leader.y)<=53);
    const exit={x:607,y:650,bridgeId:null};
    for(let i=0;i<500;i++)updateCompanion(level,cat,exit,[],.05);
    assert.equal(cat.bridgeId,null);
  }
});

test('a zombie cat reanimates on the same bridge layer where it died',()=>{
  const g=new GameState();g.zombies=[];
  const bridgeId=g.level.overpasses[0].id;
  Object.assign(g.cats[1],{x:607,y:805,bridgeId,health:0});
  g.update(idle,.05);assert.equal(g.bodies[0].bridgeId,bridgeId);
  g.continueAfterLoss();tick(g,5);
  assert.equal(g.zombies[0].bridgeId,bridgeId);
});

test('health pickup is reserved for an injured cat, even with a full-health cat next to it',()=>{
  const g=new GameState();g.zombies=[];
  const item=g.pickups.find(p=>p.kind==='health');
  for(const c of g.cats)Object.assign(c,{x:item.x,y:item.y});
  g.update(idle,0);assert.equal(item.collected,false);
  g.cats[1].health=91;
  const before=audioSnapshot(g);g.update(idle,0);
  assert.equal(item.collectedBy,'Mochi');assert.equal(g.cats[1].health,100);
  assert.ok(audioEvents(before,g).includes('mochiPowerup'));assert.ok(audioEvents(before,g).includes('heal'));
  assert.equal(item.respawnAt,30);
});

test('health respawns after exactly 30 active seconds at a valid new random location, repeatedly',()=>{
  const g=new GameState(seeded());g.zombies=[];
  const item=g.pickups.find(p=>p.kind==='health');
  const visit=()=>{Object.assign(g.leader,{x:item.x,y:item.y,bridgeId:null,health:50});g.update(idle,0);assert.equal(g.leader.health,85);assert.equal(item.collected,true);};
  for(let i=0;i<3;i++){
    const old={x:item.x,y:item.y};visit();
    tick(g,29.95);assert.equal(item.collected,true);
    tick(g,.05);assert.equal(item.collected,false);assert.equal(item.collectedBy,null);
    assert.ok(validHealthSpawn(g.level,item,old,g.pickups.filter(p=>p!==item),g.cats));
    assert.ok(!blocked(g.level,item.x,item.y,18));
  }
  g.reset();assert.deepEqual({x:g.pickups.find(p=>p.kind==='health').x,y:g.pickups.find(p=>p.kind==='health').y},{x:963,y:535});
});

test('health timer pauses on loss prompt; cannot take ground health from upper deck',()=>{
  // Isolate the original cat-only timer/height contract from encounter routing.
  const g=new GameState(seeded(),{humansEnabled:false});g.zombies=[];
  const item=g.pickups.find(p=>p.kind==='health');
  Object.assign(item,{x:607,y:805});
  Object.assign(g.leader,{x:607,y:805,bridgeId:g.level.overpasses[0].id,health:50});
  g.update(idle,0);assert.equal(item.collected,false);
  g.leader.bridgeId=null;g.update(idle,0);assert.equal(item.collected,true);
  g.cats[1].health=0;g.update(idle,.05);
  tick(g,40);assert.equal(item.collected,true);
  g.continueAfterLoss();tick(g,30);assert.equal(item.collected,false);
});

test('random spawn fallback finds clear space even with a constant obstructed random draw',()=>{
  const level=createLevel(),item=level.pickups.find(p=>p.kind==='health');
  const p=findHealthSpawn(level,item,level.pickups,[],()=>.5);
  assert.ok(p);assert.ok(validHealthSpawn(level,p,item,level.pickups,[]));
});

test('open ramp mouths permit travel along visible asphalt edges and lateral movement immediately outside',()=>{
  const level=createLevel(),bridge=level.overpasses[0],d=bridge.deck;
  for(const [y,dy] of [[686,1],[929,-1]]){
    // The previous radius-expanded barrier stopped cats even when their
    // center was entirely outside the ramp and moving parallel to its mouth.
    const across={x:d.x-15,y,dir:2};
    move(level,across,1,0,36);
    assert.ok(across.x>d.x+d.w);assert.equal(across.bridgeId,null);
    for(const x of [d.x+12,d.x+d.w-12,607]){
      const cat={x,y,dir:0};
      move(level,cat,0,dy,12);assert.equal(cat.bridgeId,bridge.id,'entry x='+x);
      move(level,cat,0,-dy,12);assert.equal(cat.bridgeId,null,'exit x='+x);
      assert.ok(Math.abs(cat.y-y)<.01);
    }
  }
  // Side walls remain solid even though the two end faces are open.
  for(const y of [700,915]){
    const ground={x:d.x-20,y,dir:2};
    move(level,ground,1,0,30);
    assert.ok(ground.x<=d.x-10);assert.equal(ground.bridgeId,null);
  }
});
