import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameState} from '../src/game-state.js';
import {blocked,clearSight} from '../src/collision.js';
import {audioSnapshot,audioEvents} from '../src/audio.js';

const idle={dx:0,dy:0,sprint:false};
const tick=(g,seconds,input=idle)=>{for(let i=0;i<Math.round(seconds/.05);i++)g.update(input,.05);};

test('opening begins inside the home, builds a visible crowd and emits one warning sound',()=>{
  const g=new GameState();g.startOpening();
  assert.equal(g.level.kind,'home');assert.equal(g.zombies.length,0);
  assert.equal(g.opening.stage,'quiet');
  for(const c of g.cats)assert.equal(blocked(g.level,c.x,c.y),false);
  tick(g,1.15);const before=audioSnapshot(g);
  tick(g,.1);assert.equal(g.opening.stage,'warning');assert.equal(g.zombies.length,1);
  assert.ok(audioEvents(before,g).includes('homeWarning'));
  assert.deepEqual(audioEvents(audioSnapshot(g),g),[]);
  tick(g,10);assert.equal(g.opening.stage,'escape');assert.equal(g.zombies.length,8);
  assert.ok(g.zombies.every(z=>z.y<=105));assert.ok(g.cats.every(c=>c.health===100));
  assert.equal(clearSight(g.level,g.leader,g.zombies[0]),false);
});

test('each cat can lead both cats out of the home into the original neighborhood with persistent state',()=>{
  for(let index=0;index<2;index++){
    const g=new GameState();g.startOpening();
    if(index)g.switchCat();
    const roster=[...g.cats];g.leader.health=83;g.score=100;
    tick(g,5.1);
    for(let i=0;i<100&&g.opening;i++)g.update({dx:0,dy:1,sprint:true},.05);
    assert.equal(g.opening,null);assert.equal(g.active,index);
    assert.equal(g.cats[0],roster[0]);assert.equal(g.cats[1],roster[1]);
    assert.equal(g.leader.health,83);assert.ok(g.leader.stamina<100);
    assert.equal(g.score,100);assert.deepEqual(g.cats.map(c=>({x:c.x,y:c.y})),g.level.spawn);
    assert.equal(g.zombies.length,8+g.zombies.filter(z=>z.origin==='home-backyard').length);assert.ok(g.zombies.length>8);assert.equal(g.pickups.length,6);
    assert.equal(g.status,'playing');
  }
});

test('front door cannot skip the warning; waits for the companion if far away',()=>{
  const g=new GameState();g.startOpening();
  Object.assign(g.cats[0],{x:380,y:460});Object.assign(g.cats[1],{x:375,y:442});
  g.update(idle,.05);assert.ok(g.opening);
  tick(g,4.8);assert.ok(g.opening);
  Object.assign(g.cats[1],{x:380,y:200});
  tick(g,.2);assert.ok(g.opening);assert.equal(g.opening.waiting,true);
  for(let i=0;i<160&&g.opening;i++)g.update(idle,.05);
  assert.equal(g.opening,null);
});

test('reset from any scene starts the opening cleanly, while default reset preserves outdoor baseline',()=>{
  const g=new GameState();g.startOpening();tick(g,6);
  g.startOpening();assert.equal(g.opening.stage,'quiet');assert.equal(g.elapsed,0);
  assert.equal(g.zombies.length,0);assert.equal(g.active,0);
  g.reset();assert.equal(g.opening,null);assert.equal(g.level.width,1728);
});

test('early and late escape carry exactly the visible backyard crowd into the exterior',()=>{
  for(const delay of [5.05,12]){
    const g=new GameState();g.startOpening();const opening=g.opening;
    tick(g,delay);
    // Exit with the cats together after the chosen amount of waiting.
    Object.assign(g.cats[0],{x:380,y:455});Object.assign(g.cats[1],{x:360,y:445});
    const ids=g.zombies.map(z=>z.openingId);
    const variants=g.zombies.map(z=>z.visualVariant);
    g.update(idle,0);
    assert.equal(g.opening,null);
    const crowd=g.zombies.filter(z=>z.origin==='home-backyard');
    const home=g.level.houses.find(h=>h.name==='Home');
    assert.equal(crowd.length,opening.spawned);
    assert.deepEqual(crowd.map(z=>z.openingId),ids);
    assert.deepEqual(crowd.map(z=>z.visualVariant),variants);
    assert.equal(new Set(variants).size,ids.length);
    assert.equal(new Set(g.zombies.slice(0,8).map(z=>z.visualVariant)).size,8);
    assert.equal(g.zombies.length,8+ids.length);
    assert.ok(crowd.every(z=>z.y<home.y&&z.x>=home.x&&z.x<=home.x+home.w&&!blocked(g.level,z.x,z.y,9)));
    assert.equal(new Set(crowd.map(z=>z.x+','+z.y)).size,crowd.length);
    g.startOpening();assert.equal(g.zombies.length,0);
  }
});

test('Level 1 remains winnable with the entire eight-zombie backyard crowd active',()=>{
  const g=new GameState();g.startOpening();tick(g,12);
  Object.assign(g.cats[0],{x:380,y:455});Object.assign(g.cats[1],{x:360,y:445});g.update(idle,0);
  assert.equal(g.zombies.length,16);
  for(const [x,y] of [[290,730],[290,550],[680,550],[680,400],[950,400],[950,180],[1370,180],[1370,250],[1600,250]]){
    for(let i=0;i<400&&g.status==='playing';i++){
      const p=g.leader,dx=x-p.x,dy=y-p.y;
      if(Math.hypot(dx,dy)<4)break;
      g.update({dx,dy,sprint:true},.05);
    }
  }
  for(let i=0;i<120&&g.status==='playing';i++)g.update(idle,.05);
  assert.equal(g.status,'won');assert.ok(g.cats.every(c=>c.life==='safe'&&c.health>0));
});
