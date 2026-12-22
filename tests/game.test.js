import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../src/game-state.js';
import { createLevel } from '../src/level.js';
import { blocked, clearSight, moveActor, distance } from '../src/collision.js';
import { updateZombie } from '../src/actors.js';
import { spriteSelection, zombieSpriteSelection } from '../src/sprites.js';
const idle = { dx:0, dy:0, sprint:false };
test('spawn positions and pickups are traversable',()=>{
  const level=createLevel();
  for(const p of [...level.spawn,...level.pickups,...level.zombies]) assert.equal(blocked(level,p.x,p.y),false,JSON.stringify(p));
});
test('movement normalizes diagonals and slides on collision',()=>{
  const l={width:100,height:100,obstacles:[{x:50,y:0,w:10,h:100}]};
  const actor={x:30,y:40,dir:0};
  const old={...actor};moveActor(l,actor,1,1,20,1);
  assert.equal(actor.x,old.x);assert.ok(actor.y>old.y);
  assert.ok(blocked(l,51,50));assert.equal(clearSight(l,{x:25,y:25},{x:80,y:25}),false);
});
test('spriting selects direction and correct atlas/frame',()=>{
  assert.deepEqual(spriteSelection({name:'Ash',mode:'idle',dir:3,phase:99}),{atlas:'ashSprint',row:3,column:0});
  assert.deepEqual(spriteSelection({name:'Mochi',mode:'walk',dir:2,phase:5.9}),{atlas:'mochiWalk',row:2,column:1});
  assert.deepEqual(spriteSelection({name:'Ash',mode:'sprint',dir:1,phase:5.9}),{atlas:'ashSprint',row:1,column:3});
});
test('walking, sprint stamina, switching, reset',()=>{
  const g=new GameState(),x=g.leader.x;
  for(let i=0;i<10;i++)g.update({dx:1,dy:0,sprint:false},.05);
  assert.ok(g.leader.x>x);assert.equal(g.leader.mode,'walk');
  g.update({dx:1,dy:0,sprint:true},.05);assert.ok(g.leader.stamina<100);assert.equal(g.leader.mode,'sprint');
  g.switchCat();assert.equal(g.leader.name,'Mochi');g.reset();assert.equal(g.leader.name,'Ash');assert.equal(g.score,0);
});
test('companion closes distance behind a leader in a clear area',()=>{
  const g=new GameState();g.zombies=[];
  g.cats[0].x=290;g.cats[0].y=740;g.cats[1].x=100;g.cats[1].y=740;
  const gap=distance(...g.cats);
  for(let i=0;i<35;i++)g.update(idle,.05);
  assert.ok(distance(...g.cats)<gap);assert.ok(distance(...g.cats)<75);
});
test('zombie attack requires visible target and respects cooldown',()=>{
  const level={width:200,height:200,obstacles:[]};
  const z={x:100,y:100,home:{x:100,y:100},phase:0,clock:0,cooldown:0};
  const c={x:111,y:100,health:100};updateZombie(level,z,[c],.05);
  assert.ok(z.alerted);assert.equal(c.health,88);
  updateZombie(level,z,[c],.05);assert.equal(c.health,88);
  level.obstacles.push({x:106,y:90,w:2,h:20});updateZombie(level,z,[{x:135,y:100,health:100}],.05);assert.equal(z.alerted,false);
});
test('pickups award points once and health is capped',()=>{
  const g=new GameState();g.zombies=[];
  Object.assign(g.leader,g.pickups[0]);g.update(idle,.05);assert.equal(g.score,100);
  g.update(idle,.05);assert.equal(g.score,100);
  const aid=g.pickups.find(p=>p.kind==='health');Object.assign(g.leader,aid,{health:90});g.update(idle,.05);assert.equal(g.leader.health,100);
});
test('both cats must enter safe zone; defeat and reset work',()=>{
  const g=new GameState();g.zombies=[];
  const s=g.level.safeZone;
  Object.assign(g.cats[0],{x:s.x+50,y:s.y+35});g.update(idle,.05);assert.equal(g.status,'playing');
  Object.assign(g.cats[1],{x:s.x+20,y:s.y+35});g.update(idle,.05);assert.equal(g.status,'won');
  g.reset();g.cats[0].health=0;g.update(idle,.05);assert.equal(g.status,'grief');
});
test('Level 1 is completable with zombies active along one representative route',()=>{
  const state=new GameState();
  const waypoints=[[290,730],[290,550],[680,550],[680,400],[950,400],[950,180],[1370,180],[1370,250],[1600,250]];
  for (const [x,y] of waypoints) {
    for(let i=0;i<400 && state.status==='playing';i++) {
      const p=state.leader, dx=x-p.x, dy=y-p.y;
      if(Math.hypot(dx,dy)<4)break;
      state.update({dx,dy,sprint:true},.05);
    }
  }
  for(let i=0;i<120 && state.status==='playing';i++)state.update(idle,.05);
  assert.equal(state.status,'won');
  assert.ok(state.cats.every(c=>c.health>0));
});

test('zombie cat animations select identity-specific atlas and cycle all directions',()=>{
  for(const name of ['Ash','Mochi'])for(let dir=0;dir<4;dir++)for(let phase=0;phase<8;phase++){
    assert.deepEqual(zombieSpriteSelection({catName:name,dir,phase:phase+.5}),
      {atlas:name.toLowerCase()+'Zombie',row:dir,column:phase%4});
  }
});

test('zombie cats patrol without overshooting their moving waypoint or flickering',()=>{
  for(const catName of ['Ash','Mochi']){
    const level={width:300,height:300,obstacles:[]};
    const zombie={catName,x:100,y:100,home:{x:100,y:100},dir:0,phase:0,clock:0,cooldown:0};
    let turns=0,last=zombie.dir;
    for(let i=0;i<600;i++){
      updateZombie(level,zombie,[],1/60);
      if(zombie.facing!==last){turns++;last=zombie.facing;}
    }
    // The original movement overshot the patrol point and turned 265 times.
    assert.ok(turns<=6,catName+' changed sprite rows '+turns+' times in ten seconds');
    assert.ok(zombie.phase>0);
  }
});

test('zombie cats navigate an obstacle without rapid visible turns or wall penetration',()=>{
  const level={width:300,height:300,obstacles:[{x:130,y:85,w:15,h:70}]};
  for(const catName of ['Ash','Mochi']){
    const zombie={catName,x:110,y:100,home:{x:110,y:100},dir:2,phase:0,clock:0,cooldown:0};
    let last=zombie.dir,previousTurn=-100,rawTurns=0;
    for(let i=0;i<600;i++){
      const rawBefore=zombie.dir;
      updateZombie(level,zombie,[],1/60);
      if(zombie.dir!==rawBefore)rawTurns++;
      assert.equal(blocked(level,zombie.x,zombie.y,9),false);
      const row=zombieSpriteSelection(zombie).row;
      if(row!==last){
        assert.ok(i-previousTurn>=9,'facing switched without a sustained direction');
        previousTurn=i;last=row;
      }
    }
    assert.ok(zombie.phase>0);
    assert.ok(rawTurns<=25,catName+' zigzagged '+rawTurns+' times near the wall');
  }
});

test('zombie cats face sustained chase direction and freeze their walk cycle during strikes',()=>{
  const level={width:300,height:300,obstacles:[]};
  const zombie={catName:'Ash',x:100,y:100,home:{x:100,y:100},dir:2,phase:0,clock:0,cooldown:0};
  const target={x:100,y:180,health:100};
  for(let i=0;i<3;i++)updateZombie(level,zombie,[target],.05);
  assert.equal(zombieSpriteSelection(zombie).row,0);
  assert.ok(zombie.y>100);
  target.x=zombie.x;target.y=zombie.y+10;
  const phase=zombie.phase;
  updateZombie(level,zombie,[target],.05);
  assert.equal(zombie.phase,phase);assert.equal(target.health,88);
});
