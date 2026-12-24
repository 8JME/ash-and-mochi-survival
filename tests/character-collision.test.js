import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameState} from '../src/game-state.js';
import {createLevel} from '../src/level.js';
import {createCats,updatePlayer,updateCompanion,updateZombie} from '../src/actors.js';
import {createHumans,updateHuman} from '../src/humans.js';
import {distance,moveActor,surfaceStep,clearSight} from '../src/collision.js';
import {bridgeBounds} from '../src/elevation.js';

const level={width:600,height:600,obstacles:[],overpasses:[],spawn:[{x:100,y:200},{x:100,y:200}],
  humanExits:{east:{x:480,y:150,w:60,h:100}}};
const human=(x,y,route=[{x:500,y:200}])=>createHumans({humans:[{id:'gray',x,y,exit:'east',route}]})[0];
const idle={dx:0,dy:0,sprint:false};
const dt=1/60;

test('both cats stop in either direction, slide sideways and never push a human',()=>{
  for(const lead of [0,1])for(const sign of [-1,1]){
    const g=new GameState();g.level=level;g.cats=createCats(level);g.active=lead;
    const h=human(200,200);g.humans=[h];
    Object.assign(g.leader,{x:200-40*sign,y:200});
    const companion=g.cats[1-lead];companion.life='safe';
    for(let i=0;i<90;i++)g.moveParty({dx:sign,dy:0,sprint:true},dt);
    assert.ok(distance(g.leader,h)>=20-1e-8);
    assert.ok(distance(g.leader,h)<23);
    assert.deepEqual([h.x,h.y],[200,200]);
    for(let i=0;i<40;i++)g.moveParty({dx:sign,dy:1,sprint:false},dt);
    assert.ok(g.leader.y>220);
    assert.ok(distance(g.leader,h)>=20-1e-8);
  }
});

test('a survivor walks around either cat in either direction, including an occupied intermediate waypoint',()=>{
  for(const index of [0,1])for(const sign of [-1,1]){
    const cat=createCats(level)[index];Object.assign(cat,{x:200,y:200});
    const exitX=200+sign*140;
    const h=human(200-sign*70,200,[{x:200,y:200},{x:exitX,y:200}]);
    const map={...level,humanExits:{east:{x:exitX-10,y:180,w:20,h:40}}};
    for(let i=0;i<1200&&h.state==='living';i++){
      updateHuman(map,h,[],dt,[cat]);
      assert.ok(distance(h,cat)>=20-1e-8);
    }
    assert.equal(h.state,'escaped',cat.name+' '+sign);
    assert.deepEqual([cat.x,cat.y],[200,200]);
  }
});

test('both companions navigate around a stationary living survivor in a passable corridor',()=>{
  const map={...level,obstacles:[{x:0,y:0,w:600,h:165},{x:0,y:235,w:600,h:365}]};
  for(const i of [0,1]){
    const cats=createCats(map),c=cats[i],leader=cats[1-i],h=human(200,200);
    Object.assign(leader,{x:320,y:200});Object.assign(c,{x:100,y:200});
    for(let j=0;j<600;j++){
      updateCompanion(map,c,leader,[],dt,[h]);
      assert.ok(distance(c,h)>=20-1e-8);
    }
    assert.ok(c.x>260,c.name+' should pass survivor');
    assert.deepEqual([h.x,h.y],[200,200]);
  }
});

test('same-layer swept contact prevents tunneling and permits separating existing overlaps',()=>{
  const a={x:100,y:200},b={x:200,y:200};
  assert.equal(surfaceStep(level,a,300,200,10,[b]),null);
  assert.ok(clearSight(level,a,b),'contact does not occlude sight');
  a.x=190;assert.equal(moveActor(level,a,1,0,60,.05,10,[b]),false);
  assert.ok(moveActor(level,a,-1,0,60,.05,10,[b]));
  a.x=b.x;a.y=b.y;
  assert.ok(moveActor(level,a,0,1,60,.05,10,[b]));
  assert.equal(b.y,200);
});

test('bridge layers are independent; a ramp transition checks the destination surface',()=>{
  const map=createLevel(),bridge=map.overpasses[0],bounds=bridgeBounds(bridge);
  const a={x:bounds.center,y:bridge.deck.y+30,bridgeId:null};
  const b={...a,bridgeId:bridge.id};
  assert.ok(surfaceStep(map,b,b.x+2,b.y,10,[a]));
  assert.equal(surfaceStep(map,b,b.x+2,b.y,10,[{...b,x:b.x+20}]),null);
  for(const sign of [-1,1]){
    const seam=sign===1?bounds.north:bounds.south;
    const entering={x:bounds.center,y:seam-sign*2,bridgeId:null};
    const occupant={x:bounds.center,y:seam+sign*4,bridgeId:bridge.id};
    assert.equal(surfaceStep(map,entering,entering.x,seam+sign*2,10,[occupant]),null);
    assert.equal(surfaceStep(map,entering,entering.x,seam+sign*2,10,[{...occupant,bridgeId:null}]).bridgeId,bridge.id);
    const leaving={x:bounds.center,y:seam+sign*2,bridgeId:bridge.id};
    const ground={x:bounds.center,y:seam-sign*5,bridgeId:null};
    assert.equal(surfaceStep(map,leaving,leaving.x,seam-sign*2,10,[ground]),null);
  }
});

test('inactive humans do not impede either cat, safe/dead cats do not impede living humans, zombies unchanged',()=>{
  for(const state of ['injured','turning','turned','escaped','living']){
    const g=new GameState();g.level=level;g.cats=createCats(level);g.humans=[human(120,200)];g.humans[0].state=state;g.humans[0].health=state==='living'?0:36;
    for(let i=0;i<20;i++)g.moveParty({dx:1,dy:0,sprint:true},dt);
    assert.ok(g.leader.x>140,state);
  }
  for(const life of ['safe','dead']){
    const g=new GameState();g.level={...level,safeZone:{x:580,y:580,w:10,h:10}};
    g.cats=createCats(level);Object.assign(g.cats[0],{x:400,y:400});
    Object.assign(g.cats[1],{x:200,y:200,life});g.humans=[human(170,200)];g.zombies=[];g.pickups=[];
    for(let i=0;i<100;i++)g.update(idle,dt);
    assert.ok(g.humans[0].x>200,life);
  }
  const z={x:100,y:200,home:{x:100,y:200},dir:0,phase:0,clock:0,cooldown:0};
  const h=human(140,200);
  for(let i=0;i<20;i++)updateZombie(level,z,[],dt,{humans:[h],damageHuman:()=>{}});
  assert.ok(z.x>100&&distance(z,h)<=25,'zombies retain original approach');
});

test('approved flight speed is 60 px/s and a fleeing survivor still avoids active cats',()=>{
  const h=human(150,200),c=createCats(level)[0];
  Object.assign(c,{x:200,y:200});
  const threat={x:100,y:200};
  const before={x:h.x,y:h.y};
  updateHuman(level,h,[threat],.05,[c]);
  assert.equal(h.mode,'flee');
  assert.ok(Math.abs(distance(h,before)-3)<1e-8);
  for(let i=0;i<300&&h.state==='living';i++){
    const old={x:h.x,y:h.y};
    updateHuman(level,h,[threat],dt,[c]);
    assert.ok(distance(h,old)<=60*dt+1e-8);
    assert.ok(distance(h,c)>=20-1e-8);
  }
  assert.ok(h.x>220);
});
