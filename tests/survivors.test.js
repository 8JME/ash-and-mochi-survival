import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG,SURVIVOR_ASSETS} from '../src/config.js';
import {createLevel} from '../src/level.js';
import {GameState} from '../src/game-state.js';
import {createHumans,updateHuman,damageHuman,advanceHumanTransformations} from '../src/humans.js';
import {blocked,distance,inRect} from '../src/collision.js';
import {loadSurvivorSprites,survivorSpriteSelections,humanZombieSpriteSelection} from '../src/sprites.js';
import {Renderer} from '../src/renderer.js';

const idle={dx:0,dy:0,sprint:false};
const tick=(g,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)g.update(idle,.05);};
const seed=()=>{let n=95;return ()=>((n=(n*1664525+1013904223)>>>0)/2**32);};
const exitHome=(g,wait)=>{
  g.startOpening();assert.equal(g.humans.length,0);tick(g,wait);
  assert.equal(g.humans.length,0);
  Object.assign(g.cats[0],{x:380,y:455});Object.assign(g.cats[1],{x:360,y:445});g.update(idle,0);
  assert.equal(g.opening,null);
};

test('four unique outdoor survivors spawn only outside and reset for either lead cat, both crowd sizes',()=>{
  for(const delay of [5.05,12]){
    const g=new GameState();exitHome(g,delay);
    const ids=g.humans.map(h=>h.id);
    assert.deepEqual(ids,['blueJacket','gray','olive','burgundy']);
    assert.equal(g.humans.filter(h=>h.exit==='west').length,2);
    assert.equal(g.humans.filter(h=>h.exit==='east').length,2);
    for(const h of g.humans){
      assert.equal(h.health,36);assert.equal(h.state,'living');assert.equal(h.bridgeId,null);
      assert.equal(blocked(g.level,h.x,h.y,CONFIG.human.radius),false);
      for(const a of [...g.cats,...g.zombies,...g.pickups,...g.humans.filter(other=>other!==h)])
        assert.ok(distance(h,a)>20,'overlap at spawn: '+h.id);
    }
    g.switchCat();assert.equal(g.leader.name,'Mochi');assert.equal(g.controllable.length,2);
    g.humans[0].health=12;g.reset();assert.deepEqual(g.humans.map(h=>h.id),ids);
    assert.equal(g.humans[0].health,36);
  }
  const disabled=new GameState(seed(),{humansEnabled:false});
  exitHome(disabled,12);assert.equal(disabled.humans.length,0);
});

test('all four unthreatened humans follow approved routes and escape without teleporting or crossing obstacles',()=>{
  const level=createLevel(),humans=createHumans(level);
  // Longer approved perimeter detours still have a bounded 30-second budget.
  for(let i=0;i<1800;i++)for(const h of humans){
    const old={x:h.x,y:h.y};
    updateHuman(level,h,[],1/60);
    assert.ok(distance(old,h)<=CONFIG.human.walkSpeed/60+1e-8);
    assert.equal(h.bridgeId,null);assert.equal(blocked(level,h.x,h.y,10),false);
  }
  for(const h of humans){assert.equal(h.state,'escaped');assert.ok(inRect(h,level.humanExits[h.exit]));assert.equal(h.health,36);}
});

test('full crowd threat detours use bounded movement and recover to exits after threats clear',()=>{
  const g=new GameState();exitHome(g,12);
  let sawFlee=false;
  for(let i=0;i<3600;i++)for(const h of g.humans){
    const old={x:h.x,y:h.y};
    updateHuman(g.level,h,i<1800?g.zombies:[],1/60);
    sawFlee ||= h.mode==='flee';
    assert.ok(distance(old,h)<=CONFIG.human.fleeSpeed/60+1e-8);
    if(!h.bridgeId)assert.equal(blocked(g.level,h.x,h.y,10),false);
    assert.equal(h.health,36);
  }
  assert.ok(sawFlee);
  assert.ok(g.humans.every(h=>h.state==='escaped'));
});

test('humans react only to visible same-layer threats and keep fleeing for up to 1.5 active seconds',()=>{
  const level={width:1000,height:1000,obstacles:[],overpasses:[],humanExits:{east:{x:900,y:400,w:50,h:100}}};
  const h=createHumans({humans:[{id:'gray',x:400,y:400,exit:'east',route:[{x:925,y:450}]}]})[0];
  updateHuman(level,h,[{x:350,y:400,bridgeId:'bridge'}],.05);assert.equal(h.mode,'walk');
  updateHuman(level,h,[{x:350,y:400}],.05);assert.equal(h.mode,'flee');assert.equal(h.threatTime,1.5);
  for(let i=0;i<29;i++)updateHuman(level,h,[],.05);
  assert.equal(h.mode,'flee');
  updateHuman(level,h,[],.05);assert.equal(h.mode,'walk');
  const obscured=createHumans({humans:[{id:'gray',x:400,y:400,exit:'east',route:[{x:925,y:450}]}]})[0];
  const wall={...level,obstacles:[{x:370,y:380,w:10,h:40}]};
  updateHuman(wall,obscured,[{x:350,y:400}],.05);assert.equal(obscured.mode,'walk');
});

test('raising a human to bridge level routes through an open ramp and forbids elevated escape',()=>{
  const level=createLevel(),h=createHumans(level)[0],bridge=level.overpasses[0];
  Object.assign(h,{x:607,y:805,bridgeId:bridge.id,route:[{x:607,y:650},{x:42,y:780}]});
  level.humanExits.west={x:600,y:790,w:30,h:30};
  updateHuman(level,h,[],.05);assert.equal(h.state,'living');assert.equal(h.bridgeId,bridge.id);
  for(let i=0;i<210;i++){updateHuman(level,h,[],.05);if(h.bridgeId)assert.ok(h.x>=562&&h.x<=652);}
  assert.equal(h.bridgeId,null);
});

test('three strikes incapacitate; exact 2s and 5s boundaries convert once at same position and layer',()=>{
  const h=createHumans(createLevel())[0],zombies=[];
  Object.assign(h,{x:607,y:805,bridgeId:'south-overpass',dir:2,facing:2});
  for(const hp of [24,12,0]){assert.equal(damageHuman(h,12),true);assert.equal(h.health,hp);}
  assert.equal(h.state,'injured');assert.equal(h.turnAge,0);
  assert.equal(damageHuman(h,12),false);
  for(let i=0;i<39;i++)advanceHumanTransformations([h],zombies,.05);
  assert.equal(h.state,'injured');advanceHumanTransformations([h],zombies,.05);
  assert.equal(h.state,'turning');
  for(let i=0;i<59;i++)advanceHumanTransformations([h],zombies,.05);
  assert.equal(h.state,'turning');assert.equal(zombies.length,0);
  advanceHumanTransformations([h],zombies,.05);
  assert.equal(h.state,'turned');assert.equal(h.turnAge,5);assert.equal(zombies.length,1);
  const z=zombies[0];assert.deepEqual([z.x,z.y,z.bridgeId,z.dir,z.humanId,z.visualVariant],[607,805,'south-overpass',2,'blueJacket','blueJacketConverted']);
  assert.deepEqual(humanZombieSpriteSelection(z),{atlas:'blueJacketConverted',row:2,column:0});
  advanceHumanTransformations([h],zombies,10);assert.equal(zombies.length,1);
});

test('conversion freezes in grief/farewell/terminal states, and newborn enemy cannot attack on creation tick',()=>{
  const g=new GameState();g.zombies=[];const h=g.humans[0];
  Object.assign(h,{x:g.leader.x,y:g.leader.y});
  damageHuman(h,36);h.turnAge=4.95;h.state='turning';
  for(const status of ['grief','won','lost','farewell']){
    g.status=status;
    if(status==='farewell')g.farewell={elapsed:0,duration:6,outcome:'won'};
    g.update(idle,.05);assert.equal(h.turnAge,4.95);assert.equal(g.zombies.length,0);
  }
  g.status='playing';g.farewell=null;g.update(idle,.05);
  assert.equal(g.zombies.length,1);assert.equal(g.leader.health,100);
  assert.equal(h.state,'turned');
  g.update(idle,.05);assert.equal(g.leader.health,88);
  g.reset();assert.equal(g.humans[0].state,'living');assert.equal(g.zombies.length,8);
});

test('terminal human records are equivalent to the cat-only baseline for gameplay and audio state',()=>{
  const on=new GameState(seed()),off=new GameState(seed(),{humansEnabled:false});
  // B.5 intentionally supersedes the B.4 no-target rule. Ineligible records must
  // still be equivalent to the original explicitly cat-only fixture.
  for(const h of on.humans)h.state='escaped';
  for(const g of [on,off]){g.zombies[0].x=305;g.zombies[0].y=630;}
  for(let i=0;i<200;i++){
    const input={dx:i<30?1:0,dy:0,sprint:false};
    on.update(input,.05);off.update(input,.05);
    for(const key of ['cats','zombies','pickups','score','status','elapsed','campaignResult'])
      assert.deepEqual(on[key],off[key],key);
    assert.ok(on.humans.every(h=>h.health===36));
  }
});

test('all survivor sprite states select the approved sheet and correct row/column',()=>{
  for(const h of createHumans(createLevel()))for(let row=0;row<4;row++)for(let phase=0;phase<8;phase++){
    Object.assign(h,{state:'living',dir:row,facing:row,phase});
    for(const [mode,suffix,col] of [['idle','Sprint',0],['walk','Walk',phase%4],['flee','Sprint',1+phase%3]]){
      h.mode=mode;assert.deepEqual(survivorSpriteSelections(h)[0],{atlas:h.id+suffix,row,column:col});
    }
    for(const [state,col] of [['injured',0],['turning',1]]){
      h.state=state;assert.deepEqual(survivorSpriteSelections(h),[{atlas:h.id+'Transition',row,column:col}]);
    }
    h.state='escaped';assert.deepEqual(survivorSpriteSelections(h),[]);
    h.state='turned';assert.deepEqual(survivorSpriteSelections(h),[]);
  }
});

test('survivor loader prepares exact two- and four-column frames and isolates missing or invalid files',async()=>{
  const oldImage=globalThis.Image,oldDocument=globalThis.document;
  globalThis.Image=class{set src(url){if(url==='missing'){this.onerror(new Error('missing'));return;}
    this.width=url==='bad'?100:url.includes('transition')?128:256;this.height=256;this.onload();}};
  globalThis.document={createElement:()=>{const frame={};frame.getContext=()=>({drawImage(...args){frame.crop=args.slice(1);}});return frame;}};
  try{
    const urls=Object.fromEntries(Object.entries(SURVIVOR_ASSETS).map(([key,s])=>[key,s.src]));
    urls.blueJacketWalk='missing';urls.grayTransition='bad';delete urls.oliveSprint;
    const loaded=await loadSurvivorSprites(urls);
    assert.equal(Object.keys(loaded).length,13);
    for(const [key,frames] of Object.entries(loaded)){
      assert.equal(frames.length,4);
      for(let row=0;row<4;row++){
        assert.equal(frames[row].length,SURVIVOR_ASSETS[key].columns);
        for(let col=0;col<frames[row].length;col++)assert.deepEqual(frames[row][col].crop,[col*64,row*64,64,64,0,0,64,64]);
      }
    }
  }finally{globalThis.Image=oldImage;globalThis.document=oldDocument;}
});

test('rendering falls back to same living identity then neutral marker, never an undead or living substitute for turning',()=>{
  const h=createHumans(createLevel())[0],calls=[],image={};
  const ctx={fillRect(){calls.push('rect');},drawImage(src,x,y,w,height){calls.push([src,x,y,w,height]);},fillText(label){calls.push(label);}};
  const renderer={ctx,atlases:{blueJacketWalk:[[image]],blueJacketConverted:[[{}]]}};
  Renderer.prototype.human.call(renderer,h);
  assert.deepEqual(calls[1],[image,h.x-32,h.y-56,64,64]);
  calls.length=0;damageHuman(h,36);
  Renderer.prototype.human.call(renderer,h);
  assert.ok(calls.includes('Blue jacket • injured'));assert.ok(calls.every(c=>!Array.isArray(c)));
  h.state='turning';calls.length=0;
  Renderer.prototype.human.call(renderer,h);
  assert.ok(calls.includes('Blue jacket • turning'));assert.ok(calls.every(c=>!Array.isArray(c)));
});

test('renderer sorts ground and elevated survivors and omits escaped or converted human records',()=>{
  const g=new GameState(),calls=[];
  for(const [i,h] of g.humans.entries())Object.assign(h,{y:[820,800,810,815][i],bridgeId:i===0?'south-overpass':null});
  g.humans[2].state='escaped';g.humans[3].state='turned';g.zombies=[];
  const ctx=new Proxy({}, {get:()=>()=>{}});
  const renderer={ctx,canvas:{width:768,height:432},camera:{},level:g.level,world:{},
    cat(){},pickup(){},minimap(){},human(h){calls.push(h.id);}};
  Renderer.prototype.draw.call(renderer,g);
  assert.deepEqual(calls,['gray','blueJacket']);
});
