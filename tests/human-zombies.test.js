import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HUMAN_ZOMBIE_ASSETS, humanZombieVariant} from '../src/config.js';
import {loadHumanZombieSprites,loadSprites,humanZombieSpriteSelection} from '../src/sprites.js';
import {Renderer} from '../src/renderer.js';
import {GameState} from '../src/game-state.js';
import {updateZombie} from '../src/actors.js';
import {blocked,steer} from '../src/collision.js';
import {CONFIG} from '../src/config.js';

test('eight human variants select all 16 directional walking cells, using the existing animation phase',()=>{
  const keys=Object.keys(HUMAN_ZOMBIE_ASSETS);
  assert.equal(keys.length,8);
  for(const [i,key] of keys.entries()){
    assert.equal(humanZombieVariant(i),key);
    for(let dir=0;dir<4;dir++)for(let frame=0;frame<8;frame++){
      assert.deepEqual(humanZombieSpriteSelection({visualVariant:key,dir,phase:frame+.2}),
        {atlas:key,row:dir,column:frame%4});
    }
  }
  const g=new GameState();
  assert.deepEqual(g.zombies.map(z=>z.visualVariant),keys);
  g.reset();assert.deepEqual(g.zombies.map(z=>z.visualVariant),keys);
});

test('human atlas loading slices 64px cells and isolates missing and wrong-sized art; cat failures stay fatal',async()=>{
  const oldImage=globalThis.Image,oldDocument=globalThis.document;
  globalThis.Image=class {
    set src(url){
      if(url==='missing'){this.onerror(new Error('missing'));return;}
      this.width=url==='wrong'?128:256;this.height=256;this.onload();
    }
  };
  globalThis.document={createElement:()=> {
    const frame={};frame.getContext=()=>({drawImage(...args){frame.crop=args.slice(1);}});
    return frame;
  }};
  try{
    const manifest={...HUMAN_ZOMBIE_ASSETS,teal:'missing',rust:'wrong'};
    delete manifest.navy;
    const result=await loadHumanZombieSprites(manifest);
    assert.equal(Object.keys(result).length,5);
    for(const key of ['teal','rust','navy'])assert.equal(result[key],undefined);
    for(const frames of Object.values(result)){
      assert.equal(frames.length,4);
      for(let row=0;row<4;row++)for(let col=0;col<4;col++){
        assert.equal(frames[row].length,4);
        assert.deepEqual(frames[row][col].crop,[col*64,row*64,64,64,0,0,64,64]);
      }
    }
    await assert.rejects(loadSprites({ashWalk:'missing'}),/missing/);
  }finally{globalThis.Image=oldImage;globalThis.document=oldDocument;}
});

test('human rendering keeps ground anchor, alert and shadow; missing art uses original visible silhouette',()=>{
  const z={x:100.2,y:200.2,visualVariant:'plum',dir:2,phase:3.8,alerted:true};
  const image={frame:true};
  const calls=[];
  const ctx={fillRect(...args){calls.push(['rect',this.fillStyle,...args]);},drawImage(...args){calls.push(['image',...args]);}};
  const atlas=Array.from({length:4},()=>Array(4));atlas[2][3]=image;
  const original={...z};
  Renderer.prototype.zombie.call({ctx,atlases:{plum:atlas}},z);
  assert.deepEqual(calls,[['rect','#30392e88',93,197,16,5],['image',image,68,144,64,64],
    ['rect','#dc966b',99,147,3,5],['rect','#dc966b',99,154,3,2]]);
  assert.deepEqual(z,original);
  calls.length=0;
  Renderer.prototype.zombie.call({ctx,atlases:{}},z);
  assert.ok(calls.length>8);assert.ok(calls.every(c=>c[0]==='rect'));
  assert.ok(calls.some(c=>c[1]==='#dc966b'));
  assert.deepEqual(z,original);
});

test('visual variant metadata has no effect on zombie simulation',()=>{
  const g=new GameState();
  for(const initial of g.zombies){
    const a=structuredClone(initial),b=structuredClone(initial);
    delete b.visualVariant;
    const catsA=structuredClone(g.cats),catsB=structuredClone(g.cats);
    for(let i=0;i<200;i++){
      updateZombie(g.level,a,catsA,.05);
      updateZombie(g.level,b,catsB,.05);
    }
    delete a.visualVariant;
    assert.deepEqual(a,b);assert.deepEqual(catsA,catsB);
  }
});

test('human sprites and fallback share y-depth sorting and bridge occlusion',()=>{
  const state=new GameState(Math.random,{humansEnabled:false}),bridge=state.level.overpasses[0];
  const calls=[],image={};
  const ctx=new Proxy({drawImage(src){if(src===image)calls.push('sprite');},
    fillRect(){if(this.fillStyle==='#30392e88')calls.push('shadow');else if(this.fillStyle==='#303b36')calls.push('bridge');else calls.push('rectangle');}},
    {get(target,key){return key in target?target[key]:()=>{};}});
  const draw=key=>{
    calls.length=0;
    const a={x:607,y:815,dir:0,phase:0,visualVariant:key};
    state.zombies=[{...a,y:820,bridgeId:bridge.id},{...a,y:810},{...a,y:800}];
    // Retain the actual bridge drawing and zombie renderer; exclude unrelated actors.
    const order=[];
    const renderer={ctx,canvas:{width:768,height:432},camera:{},level:state.level,world:{},
      atlases:{plum:[[image]]},cat(){},pickup(){},minimap(){},
      zombie(z){order.push(z.y);Renderer.prototype.zombie.call(this,z);}};
    Renderer.prototype.draw.call(renderer,state);
    assert.deepEqual(order,[800,810,820]);
    const shadows=calls.map((c,i)=>c==='shadow'?i:-1).filter(i=>i>=0);
    assert.equal(shadows.length,3);
    // The deck's rectangle commands appear between the ground and raised actors.
    const bridgeCalls=calls.map((c,i)=>c==='bridge'?i:-1).filter(i=>i>=0);
    assert.ok(bridgeCalls.length>0);
    assert.ok(bridgeCalls.every(i=>i>shadows[1]&&i<shadows[2]));
    if(key==='plum')assert.equal(calls.filter(c=>c==='sprite').length,3);
  };
  draw('plum');draw('missing');
});

test('human patrols arrive without rapid left/right reversals at 30, 60 and 120 fps',()=>{
  const level={width:1000,height:1000,obstacles:[],overpasses:[]};
  for(const fps of [30,60,120]){
    const z={x:500,y:500,home:{x:500,y:500},clock:0,dir:0,phase:0,cooldown:0,visualVariant:'teal'};
    let rawTurns=0,visibleTurns=0,last=z.dir,previousX=z.x,previousY=z.y;
    for(let i=0;i<fps*10;i++){
      const raw=z.dir;
      updateZombie(level,z,[],1/fps);
      const row=humanZombieSpriteSelection(z).row;
      if(row!==last){visibleTurns++;last=row;}
      if(z.dir!==raw)rawTurns++;
      assert.ok(Math.hypot(z.x-previousX,z.y-previousY)<=CONFIG.zombie.patrolSpeed/fps+1e-8);
      previousX=z.x;previousY=z.y;
    }
    assert.ok(visibleTurns<=6, fps+' fps visible turns: '+visibleTurns);
    assert.ok(rawTurns<=6, fps+' fps raw turns: '+rawTurns);
    assert.ok(z.phase>0);
  }
});

test('all street and carried backyard human variants patrol without flicker or obstacle penetration',()=>{
  const g=new GameState(),idle={dx:0,dy:0,sprint:false};g.startOpening();
  for(let i=0;i<240;i++)g.update(idle,.05);
  Object.assign(g.cats[0],{x:380,y:455});Object.assign(g.cats[1],{x:360,y:445});
  g.update(idle,0);assert.equal(g.zombies.length,16);
  for(const z of g.zombies){
    let previousTurn=-100,row=z.dir,rawTurns=0;
    for(let i=0;i<600;i++){
      const rawBefore=z.dir;
      updateZombie(g.level,z,[],1/60);
      if(z.dir!==rawBefore)rawTurns++;
      const selected=humanZombieSpriteSelection(z).row;
      if(selected!==row){assert.ok(i-previousTurn>=9);previousTurn=i;row=selected;}
      // Elevated actors may overlap ground geometry; only assert ground clearance.
      if(!z.bridgeId)assert.equal(blocked(g.level,z.x,z.y,9),false);
    }
    assert.ok(rawTurns<=25,z.visualVariant+' raw direction changes: '+rawTurns);
  }
});

test('human patrols navigate a wall without rapidly changing sprite rows',()=>{
  const level={width:300,height:300,obstacles:[{x:130,y:85,w:15,h:70}]};
  const z={x:110,y:100,home:{x:110,y:100},dir:2,phase:0,clock:0,cooldown:0,visualVariant:'plum'};
  let row=z.dir,previousTurn=-100,rawTurns=0;
  for(let i=0;i<600;i++){
    const raw=z.dir;
    updateZombie(level,z,[],1/60);
    if(z.dir!==raw)rawTurns++;
    assert.equal(blocked(level,z.x,z.y,9),false);
    const selected=humanZombieSpriteSelection(z).row;
    if(row!==selected){assert.ok(i-previousTurn>=9);previousTurn=i;row=selected;}
  }
  assert.ok(rawTurns<=25);
  assert.ok(z.phase>0);
});

test('human chase retains legacy steering, animation, alert and strike behavior after patrol',()=>{
  const level={width:500,height:500,obstacles:[]};
  const z={x:150,y:150,home:{x:150,y:150},clock:0,dir:1,facing:1,phase:0,cooldown:0,
    visualVariant:'sage',avoidHeading:{dx:-1,dy:0,remaining:.3},pendingFacing:3,facingTime:.1};
  const reference=structuredClone(z);
  const target={x:150,y:250,health:100,life:'active'};
  for(let i=0;i<20;i++){
    assert.ok(steer(level,reference,target,CONFIG.zombie.chaseSpeed,.05,9));
    reference.phase+=.05*5;
    updateZombie(level,z,[target],.05);
    assert.equal(z.x,reference.x);assert.equal(z.y,reference.y);assert.equal(z.phase,reference.phase);
    assert.equal(z.dir,reference.dir);assert.equal(humanZombieSpriteSelection(z).row,reference.dir);
    assert.equal(z.alerted,true);assert.equal(z.avoidHeading,null);
  }
  target.y=z.y+10;
  const phase=z.phase;
  updateZombie(level,z,[target],.05);
  assert.equal(target.health,100-CONFIG.zombie.damage);
  assert.equal(z.phase,phase);assert.equal(z.alerted,true);
  updateZombie(level,z,[target],.05);
  assert.equal(target.health,100-CONFIG.zombie.damage);
});
