import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameState} from '../src/game-state.js';
import {computeViewport} from '../src/viewport.js';
const idle={dx:0,dy:0,sprint:false};
const tick=(g,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)g.update(idle,.05);};
const kill=(g,index)=>{g.cats[index].health=0;g.update(idle,.05);};
const arrive=(g,index)=>{
  const s=g.level.safeZone;Object.assign(g.cats[index],{x:s.x+s.w/2,y:s.y+s.h/2});g.update(idle,.05);
};

test('larger viewports show more world, portrait layout preserves aspect, and world bounds cap widescreens',()=>{
  const world={width:1728,height:960};
  const phone=computeViewport(390,470,world),desktop=computeViewport(900,500,world),large=computeViewport(1900,900,world);
  assert.ok(large.width>desktop.width&&large.height>desktop.height);
  assert.ok(phone.height>phone.width);
  assert.ok(Math.abs(phone.width/phone.height-390/470)<.005);
  const wide=computeViewport(3440,1400,world);
  assert.ok(wide.width<=world.width&&wide.height<=world.height);
  assert.ok(Math.abs(wide.width/wide.height-3440/1400)<.005);
});
for(const index of [0,1]){
  test('death prompt names '+(index===0?'Ash':'Mochi')+' and survivor; reanimation starts only after Continue',()=>{
    const g=new GameState();g.zombies=[];kill(g,index);
    assert.equal(g.status,'grief');assert.equal(g.deathNotice.deceased,g.cats[index].name);
    assert.equal(g.deathNotice.survivor,g.cats[1-index].name);
    assert.equal(g.leader,g.cats[1-index]);
    assert.equal(g.cats[index].life,'dead');
    assert.equal(g.ghosts.length,1);assert.equal(g.bodies.length,1);
    const pausedAt=g.elapsed;
    tick(g,12);assert.equal(g.zombies.length,0);assert.equal(g.bodies[0].age,0);assert.equal(g.elapsed,pausedAt);
    assert.equal(g.continueAfterLoss(),true);assert.equal(g.status,'playing');
    assert.equal(g.bodies[0].age,0);
    tick(g,4.95);assert.equal(g.zombies.length,0);assert.equal(g.bodies[0].reanimated,false);
    tick(g,.05);assert.equal(g.zombies.length,1);assert.equal(g.zombies[0].catName,g.cats[index].name);
    assert.equal(g.bodies[0].reanimated,true);
    assert.equal(g.switchCat(),false);assert.equal(g.leader,g.cats[1-index]);
    // Move survivor far from death site; ghost follows without obstacle checks.
    g.leader.x=350;g.leader.y=730;
    const old=g.ghosts[0].x;tick(g,.5);assert.ok(g.ghosts[0].x>old);
    assert.equal(g.zombies.length,1);
  });
}
test('nonphysical spirit and corpse cannot collect pickups or heal dead cat',()=>{
  const g=new GameState();g.zombies=[];kill(g,0);g.continueAfterLoss();
  const pickup=g.pickups[0];Object.assign(g.ghosts[0],pickup);Object.assign(g.bodies[0],pickup);
  g.cats[1].x=40;g.cats[1].y=40;g.update(idle,.05);
  assert.equal(pickup.collected,false);assert.equal(g.cats[0].health,0);
});
test('reanimated cat is hostile, but safe cats are immune to attacks',()=>{
  const g=new GameState();g.zombies=[];kill(g,0);g.continueAfterLoss();tick(g,5);
  const z=g.zombies[0];Object.assign(g.cats[1],{x:z.x+10,y:z.y});
  const health=g.cats[1].health;g.update(idle,.05);assert.ok(g.cats[1].health<health);
  const h=new GameState();h.zombies=[];arrive(h,0);
  const safe=h.cats[0];h.zombies.push({x:safe.x,y:safe.y,home:{x:safe.x,y:safe.y},clock:0,cooldown:0,phase:0});
  const before={x:safe.x,y:safe.y,health:safe.health};
  tick(h,1);assert.deepEqual({x:safe.x,y:safe.y,health:safe.health},before);
});
test('safe arrival automatically selects other cat and locks the safe cat regardless of arrival order',()=>{
  for(const index of [0,1]){
    const g=new GameState();g.zombies=[];g.active=index;arrive(g,index);
    assert.equal(g.cats[index].life,'safe');assert.equal(g.leader,g.cats[1-index]);assert.equal(g.switchCat(),false);
    const safe={x:g.cats[index].x,y:g.cats[index].y};g.update({dx:1,dy:0,sprint:true},.05);
    assert.deepEqual({x:g.cats[index].x,y:g.cats[index].y},safe);
    arrive(g,1-index);assert.equal(g.status,'won');assert.equal(g.safeCats.length,2);
  }
});
test('single survivor reaches safe house and ghost says farewell before departing; victory continues',()=>{
  const g=new GameState();g.zombies=[];kill(g,1);g.continueAfterLoss();arrive(g,0);
  assert.equal(g.status,'farewell');assert.equal(g.farewell.message,'Mochi: Ash, you made it. Carry on for both of us. You can have my treats now, so enjoy every bite. I will always be with you.');
  tick(g,5);assert.equal(g.bodies[0].reanimated,true);assert.equal(g.status,'farewell');
  tick(g,1);assert.equal(g.status,'won');assert.ok(g.ghosts.every(v=>v.departed));
  assert.equal(g.safeCats.length,1);
  assert.deepEqual(g.campaignResult.survivors.map(c=>c.name),['Ash']);
  assert.deepEqual(g.campaignResult.deceased,['Mochi']);
});
test('both deaths trigger joint farewell, both bodies reanimate, then defeat',()=>{
  const g=new GameState();g.zombies=[];kill(g,0);g.continueAfterLoss();kill(g,1);
  assert.equal(g.status,'farewell');assert.match(g.farewell.message,/Ash & Mochi/);
  assert.equal(g.ghosts.length,2);tick(g,5);assert.ok(g.bodies.every(b=>b.reanimated));
  tick(g,1);assert.equal(g.status,'lost');assert.ok(g.ghosts.every(v=>v.departed));
});
test('a cat already safe when the other dies still wins after spirit farewell',()=>{
  const g=new GameState();g.zombies=[];arrive(g,1);kill(g,0);
  assert.equal(g.status,'farewell');assert.match(g.farewell.message,/Ash: Mochi/);
  tick(g,6);assert.equal(g.status,'won');assert.equal(g.safeCats[0].name,'Mochi');
  g.reset();assert.equal(g.status,'playing');assert.equal(g.bodies.length,0);assert.equal(g.ghosts.length,0);
  assert.ok(g.cats.every(c=>c.life==='active'&&c.health===100));
});

test('resume gives endangered survivor a brief chance to move before attacks return',()=>{
  const g=new GameState();g.zombies=[];kill(g,0);
  const cat=g.cats[1];cat.health=1;
  g.zombies.push({x:cat.x,y:cat.y,home:{x:cat.x,y:cat.y},clock:0,cooldown:0,phase:0});
  tick(g,10);assert.equal(cat.health,1);g.continueAfterLoss();
  tick(g,1);assert.equal(cat.health,1);assert.equal(g.status,'playing');
  tick(g,.55);assert.equal(cat.health,0);assert.equal(g.status,'farewell');
});
