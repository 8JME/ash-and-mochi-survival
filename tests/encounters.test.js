import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG} from '../src/config.js';
import {GameState} from '../src/game-state.js';
import {selectZombieTarget,updateZombie} from '../src/actors.js';
import {damageHuman} from '../src/humans.js';
import {audioEvents,audioSnapshot} from '../src/audio.js';
import {updatePickups,validHealthSpawn} from '../src/pickups.js';
import {distance} from '../src/collision.js';
import {sameElevation} from '../src/elevation.js';

const level={width:600,height:600,obstacles:[],overpasses:[]};
const zombie=(x=200,y=200,extra={})=>({x,y,home:{x,y},dir:0,phase:0,clock:0,cooldown:0,alerted:false,...extra});
const cat=(x,y,extra={})=>({x,y,life:'active',health:100,...extra});
const human=(x,y,extra={})=>({id:'gray',x,y,state:'living',health:36,dir:0,facing:0,phase:0,...extra});
const idle={dx:0,dy:0,sprint:false};
const tick=(g,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)g.update(idle,.05);};
const seed=n=>()=>((n=(n*1664525+1013904223)>>>0)/2**32);

test('nearest visible target wins, with cats first only on exact ties and deterministic same-species order',()=>{
  const z=zombie(),a=cat(240,200),b=cat(160,200),h=human(200,240),h2=human(200,160,{id:'olive'});
  const choose=(cats,humans)=>selectZombieTarget(level,z,cats,humans).target;
  assert.equal(choose([a,b],[h,h2]),a);
  assert.equal(choose([],[h,h2]),h);
  h.y=239.999;assert.equal(choose([a,b],[h,h2]),h,'even a marginally nearer human wins');
  h.y=241;assert.equal(choose([a,b],[h,h2]),a);
  b.x=199;assert.equal(choose([a,b],[h,h2]),b);
});

test('target selection rejects dead/safe cats, escaped or transforming humans, occlusion, range and other layers',()=>{
  const z=zombie(),valid=human(260,200), wall={...level,obstacles:[{x:210,y:160,w:5,h:20}]};
  const cats=[cat(205,200,{life:'safe'}),cat(205,200,{health:0}),cat(205,200,{life:'dead'}),
    cat(205,200,{bridgeId:'upper'}),cat(500,500)];
  const humans=['injured','turning','turned','escaped'].map(state=>human(205,200,{state}));
  humans.push(human(205,200,{health:0}),human(205,200,{bridgeId:'upper'}),human(500,500));
  assert.equal(selectZombieTarget(level,z,cats,humans).target,null);
  assert.equal(selectZombieTarget(level,z,cats,[...humans,valid]).target,valid);
  const behind=human(240,162);
  assert.equal(selectZombieTarget(wall,z,[],[behind]).target,null);
  assert.equal(selectZombieTarget(level,z,[],[human(350,200)]).kind,'human');
  assert.equal(selectZombieTarget(level,z,[],[human(350.001,200)]).target,null);
});

test('all enemy types strike the nearer human and retain normal cat damage/cooldown when switching',()=>{
  for(const extra of [{visualVariant:'plum'},{catName:'Ash'},{catName:'Mochi'},{humanId:'olive',visualVariant:'oliveConverted'}]){
    const z=zombie(200,200,extra),c=cat(220,200),h=human(210,200);
    const encounter={humans:[h],damageHuman};
    updateZombie(level,z,[c],.05,encounter);
    assert.equal(h.health,24);assert.equal(c.health,100);assert.equal(z.alerted,true);assert.equal(z.alertedCat,false);
    updateZombie(level,z,[c],.05,encounter);assert.equal(h.health,24);
    c.x=201;c.resumeGrace=1;z.cooldown=0;
    updateZombie(level,z,[c],.05,encounter);
    assert.equal(c.health,100);assert.equal(z.alertedCat,true);
    c.resumeGrace=0;updateZombie(level,z,[c],.05,encounter);
    assert.equal(c.health,88);assert.equal(h.health,24);
  }
});

test('human attack cooldown and three hits trigger lifecycle, not a scripted transformation',()=>{
  const z=zombie(),h=human(210,200),encounter={humans:[h],damageHuman};
  let hits=0,last=h.health;
  for(let i=0;i<60&&h.state==='living';i++){
    updateZombie(level,z,[],.05,encounter);
    if(h.health!==last){hits++;last=h.health;}
    if(i===0)assert.equal(h.health,24);
    if(i===1)assert.equal(h.health,24);
  }
  assert.equal(hits,3);assert.equal(h.health,0);assert.equal(h.state,'injured');assert.equal(h.turnAge,0);
  const prior=z.cooldown;updateZombie(level,z,[],.05,encounter);
  assert.equal(z.alerted,false);assert.equal(h.health,0);assert.ok(z.cooldown<prior);
});

test('live enemy iteration invalidates a lethal human target immediately, ages it next tick and converts once',()=>{
  const g=new GameState(seed(1));const h=g.humans[0];
  g.humans=[h];Object.assign(h,{x:300,y:645,route:[{x:305,y:755}]});
  // Controlled encounter fixture: three existing enemies adjacent; fourth must retarget.
  g.zombies=Array.from({length:4},()=>zombie(300,645));
  g.update(idle,.05);
  assert.equal(h.state,'injured');assert.equal(h.health,0);assert.equal(h.turnAge,0);
  assert.equal(g.zombies.filter(z=>z.cooldown>0).length,3);
  assert.equal(g.zombies[3].alerted,false);
  tick(g,1.95);assert.equal(h.state,'injured');
  g.update(idle,.05);assert.equal(h.state,'turning');assert.equal(h.turnAge>=2-1e-8,true);
  tick(g,2.95);assert.equal(h.state,'turning');assert.equal(g.zombies.length,4);
  g.update(idle,.05);assert.equal(h.state,'turned');assert.equal(g.zombies.length,5);
  const converted=g.zombies.at(-1);
  assert.equal(converted.humanId,h.id);assert.equal(converted.visualVariant,h.id+'Converted');
  assert.equal(converted.clock,0);assert.equal(converted.phase,0);assert.equal(converted.cooldown,0);
  assert.equal(converted.x,h.x);assert.equal(converted.y,h.y);
  tick(g,.1);assert.ok(converted.clock>0);
  assert.equal(g.zombies.filter(z=>z.humanId===h.id).length,1);
});

test('escape before the enemy loop prevents strikes even at zero elapsed time',()=>{
  const g=new GameState();const h=g.humans[0];g.humans=[h];
  const exit=g.level.humanExits[h.exit],x=exit.x+exit.w/2,y=exit.y+exit.h/2;
  Object.assign(h,{x,y});g.zombies=[zombie(x,y)];
  Object.assign(g.cats[0],{x:400,y:740});Object.assign(g.cats[1],{x:430,y:740});
  g.update(idle,0);
  assert.equal(h.state,'escaped');assert.equal(h.health,36);assert.equal(g.zombies[0].alerted,false);
});

test('human pursuit and damage are visually alerted but do not emit cat alert/hurt sounds; switching to a cat emits alert',()=>{
  const g=new GameState();const h=g.humans[0],z=zombie(300,645);
  g.humans=[h];g.zombies=[z];Object.assign(h,{x:310,y:645});
  const before=audioSnapshot(g);
  updateZombie({...level,height:960,width:1728},z,g.cats,.05,{humans:[h],damageHuman});
  assert.equal(z.alerted,true);assert.equal(z.alertedCat,false);assert.equal(h.health,24);
  assert.ok(!audioEvents(before,g).some(e=>e==='alert'||e==='hurt'));
  const pursuing=audioSnapshot(g);
  Object.assign(g.cats[0],{x:301,y:645});z.cooldown=0;
  updateZombie({...level,height:960,width:1728},z,g.cats,.05,{humans:[h],damageHuman});
  assert.equal(z.alertedCat,true);assert.equal(g.cats[0].health,88);
  assert.ok(audioEvents(pursuing,g).includes('alert'));assert.ok(audioEvents(pursuing,g).includes('hurt'));
  assert.ok(!audioEvents(audioSnapshot(g),g).includes('alert'));
});

test('health respawn avoids all physical human states and ignores escaped/turned records; humans cannot collect',()=>{
  for(const state of ['living','injured','turning','escaped','turned']){
    const g=new GameState();g.zombies=[];const item=g.pickups.find(p=>p.kind==='health');
    const p={x:1000,y:800},h=g.humans[0];g.humans=[h];Object.assign(h,p,{state,health:12});
    assert.ok(validHealthSpawn(g.level,p,item,g.pickups,[...g.cats]));
    item.collected=true;item.respawnAt=0;
    const vals=[(p.x-18)/(g.level.width-36),(p.y-18)/(g.level.height-36)];let i=0;
    updatePickups(g,()=>vals[i++%2]);
    assert.equal(item.collected,false);
    if(['living','injured','turning'].includes(state))assert.ok(distance(item,p)>=38);
    else assert.deepEqual({x:item.x,y:item.y},p);
    Object.assign(h,{x:item.x,y:item.y,state:'living',health:12});
    updatePickups(g);assert.equal(h.health,12);assert.equal(item.collected,false);
  }
});

const ordinaryRoute=[[290,730],[290,550],[680,550],[680,400],[950,400],[950,180],[1370,180],[1370,250],[1600,250]];
const underRoute=[[290,730],[290,770],[680,770],[680,550],[680,400],[950,400],[950,180],[1370,180],[1370,250],[1600,250]];
const raisedRoute=[[290,730],[290,550],[607,650],[607,940],[690,940],[690,550],[680,400],[950,400],[950,180],[1370,180],[1370,250],[1600,250]];

test('both lead cats can win with active humans, early/late crowds and ordinary, underpass and raised routes',()=>{
  for(const [name,route] of [['ordinary',ordinaryRoute],['under',underRoute],['raised',raisedRoute]])
    for(const fps of [20,30,60])for(const delay of [5.05,12])for(const lead of [0,1]){
      const dt=1/fps;
      const g=new GameState(seed(95+lead));g.startOpening();if(lead)g.switchCat();for(let i=0;i<Math.round(delay/dt);i++)g.update(idle,dt);
      Object.assign(g.cats[0],{x:380,y:455});Object.assign(g.cats[1],{x:360,y:445});g.update(idle,0);
      assert.equal(g.humans.length,4);
      let elevated=false;
      const step=input=>{
        g.update(input,dt);
        for(const h of g.humans)if(h.state==='living')for(const cat of g.controllable)
          if(sameElevation(h,cat))assert.ok(distance(h,cat)>=20-1e-6,'living cat/human overlap');
      };
      for(const [x,y] of route)for(let i=0;i<fps*20&&g.status==='playing';i++){
        const dx=x-g.leader.x,dy=y-g.leader.y;if(Math.hypot(dx,dy)<4)break;
        step({dx,dy,sprint:true});elevated ||= Boolean(g.leader.bridgeId);
      }
      for(let i=0;i<fps*6&&g.status==='playing';i++)step(idle);
      assert.equal(g.status,'won', name+' '+fps+'fps '+delay+' lead '+lead);
      assert.equal(g.safeCats.length,2);assert.ok(g.cats.every(c=>c.health>0));
      if(name==='raised')assert.ok(elevated);
      assert.deepEqual(g.campaignResult.survivors.map(c=>c.name),['Ash','Mochi']);
    }
});

test('normal 60 fps gameplay produces real human hits and conditional conversion with no damage injection',()=>{
  let sawEscape=false;
  for(const [route,delay,lead] of [[ordinaryRoute,5.05,0],[ordinaryRoute,5.05,1],[ordinaryRoute,12,0],[raisedRoute,12,0]]){
    const g=new GameState(seed(95+lead));g.startOpening();if(lead)g.switchCat();
    const dt=1/60;for(let i=0;i<Math.round(delay/dt);i++)g.update(idle,dt);
    Object.assign(g.cats[0],{x:380,y:455});Object.assign(g.cats[1],{x:360,y:445});g.update(idle,0);
    const observations=new Set();let hpBefore=36;
    const step=input=>{
      g.update(input,dt);
      const h=g.humans.find(h=>h.id==='burgundy');
      if(h.health<hpBefore){assert.equal(hpBefore-h.health,CONFIG.zombie.damage);hpBefore=h.health;}
      observations.add(h.state);
    };
    for(const [x,y] of route)for(let i=0;i<1200&&g.status==='playing';i++){
      const dx=x-g.leader.x,dy=y-g.leader.y;if(Math.hypot(dx,dy)<4)break;
      step({dx,dy,sprint:true});
    }
    for(let i=0;i<360&&g.status==='playing';i++)step(idle);
    assert.equal(g.status,'won');assert.equal(g.safeCats.length,2);
    sawEscape ||= g.humans.some(h=>h.state==='escaped');
    const h=g.humans.find(h=>h.id==='burgundy');
    assert.ok(h.health<36,'live attacks must occur in the encounter');
    assert.equal(h.state,'turned');
    for(const state of ['living','injured','turning','turned'])assert.ok(observations.has(state));
    assert.equal(g.zombies.filter(z=>z.humanId===h.id).length,1);
    assert.equal(g.humans.find(h=>h.id==='olive').state,'turned','additional natural conversion on the longer eastern route');
  }
  assert.ok(sawEscape,'early escape remains possible in normal gameplay');
});
