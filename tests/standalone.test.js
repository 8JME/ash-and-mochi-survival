import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {CONFIG,HUMAN_ZOMBIE_ASSETS,SURVIVOR_ASSETS} from '../src/config.js';
import {AUDIO_ASSETS} from '../src/audio-assets.js';

const readProject = path => fs.readFile(new URL('../'+path,import.meta.url),'utf8');
const {version} = JSON.parse(await readProject('package.json'));
const standalonePath = 'dist/ash-and-mochi-level-1-v'+version+'.html';

test('package, modular title, standalone filename/title and current public documentation identify the same version',async()=>{
  const label = html => html.match(/class="title-kicker">ASH &amp; MOCHI · v([^<]+)</)?.[1];
  assert.equal(label(await readProject('index.html')),version);
  assert.equal(label(await readProject(standalonePath)),version);
  assert.ok((await readProject('README.md')).includes('## Current version: v'+version+' —'));
  assert.ok((await readProject('README.md')).includes(standalonePath));
  assert.ok((await readProject('docs/GAME_DESIGN.md')).startsWith('# Game design — implemented baseline v'+version+'\n'));
  assert.ok((await readProject('docs/ARCHITECTURE.md')).startsWith('# Architecture — v'+version+'\n'));
});

/**
 * Exercise the generated bundle in a lightweight fake browser environment.
 * This checks bootstrap and the frame loop, not real browser visual quality.
 */
test('standalone embeds six cat and 24 human atlases and completes its first game frame', async ()=>{
  const html=await readProject(standalonePath);
  let script=html.match(/<script>([\s\S]+)<\/script>/)[1];
  assert.equal((script.match(/data:image\/png;base64,/g)||[]).length,30);
  assert.equal((script.match(/data:audio\/[a-z0-9]+;base64,/gi)||[]).length,Object.keys(AUDIO_ASSETS).length);
  // Expose the state only in this test VM, never in the shipped game.
  script=script.replace('const state = new GameState();','const state = new GameState(); globalThis.__testState=state;');
  const context=new Proxy({}, {get:()=>()=>{}});
  const elements=new Map(), frames=[],windowEvents={};
  function element(name) {
    if(!elements.has(name)){
      const node={value:0,hidden:false,width:768,height:432,textWrites:0,focus(){},
        classList:{toggle(){}},getContext:()=>context,handlers:{},addEventListener(type,fn){this.handlers[type]=fn;}};
      let current='';Object.defineProperty(node,'textContent',{get(){return current},set(v){current=v;node.textWrites++;}});
      elements.set(name,node);
    }
    return elements.get(name);
  }
  const fake={
    document:{querySelector:element,querySelectorAll:()=>[],createElement:()=>element(Symbol())},
    window:{addEventListener(type,fn){(windowEvents[type]??=[]).push(fn);}},
    Image:class {width=1246;height=1263;set src(v){assert.ok(v.startsWith('data:image/png;base64,'));const png=Buffer.from(v.split(',')[1],'base64');this.width=png.readUInt32BE(16);this.height=png.readUInt32BE(20);this.onload();}},
    requestAnimationFrame:fn=>frames.push(fn),
    console:{error(...args){throw new Error(args.join(' '));}}
  };
  vm.runInNewContext(script,fake);
  await new Promise(resolve=>setImmediate(resolve));
  for (const [manifest,embedded] of [[CONFIG.assets,fake.EMBEDDED_ASSETS],[HUMAN_ZOMBIE_ASSETS,fake.EMBEDDED_HUMAN_ZOMBIE_ASSETS],[Object.fromEntries(Object.entries(SURVIVOR_ASSETS).map(([key,spec])=>[key,spec.src])),fake.EMBEDDED_SURVIVOR_ASSETS]]) {
    assert.deepEqual(Object.keys(embedded),Object.keys(manifest));
    for(const [key,path] of Object.entries(manifest)) assert.equal(embedded[key],'data:image/png;base64,'+(await fs.readFile(new URL('../'+path,import.meta.url))).toString('base64'));
  }
  assert.equal(element('#load-status').hidden,true);
  assert.ok(frames.length>0);
  let time=16; const frame=()=>frames.shift()(time+=50);frame();
  assert.equal(element('#score').textContent,'0');
  assert.equal(element('#ash-hp').textContent,'100 HP');
  assert.equal(element('#overlay').hidden,true);
  assert.equal(element('#title-screen').hidden,false);
  assert.equal(element('#start-game').disabled,false);
  element('#start-game').handlers.click();
  assert.equal(element('#title-screen').hidden,true);
  const state=fake.__testState;
  // Verify the real Start button opens the playable home, then move through
  // the front-door portal using the same keyboard input as the user.
  const exitHome=()=>{
    assert.equal(state.level.kind,'home');assert.equal(state.humans.length,0);
    for(let i=0;i<110;i++)frame();
    assert.match(element('#objective').textContent,/Zombies in the backyard/);
    for(const fn of windowEvents.keydown||[])fn({key:'s',preventDefault(){}});
    for(let i=0;i<100&&state.opening;i++)frame();
    for(const fn of windowEvents.keyup||[])fn({key:'s'});
    assert.equal(state.opening,null);assert.equal(state.humans.length,4);
    assert.equal(state.leader.x,178);
    assert.match(element('#objective').textContent,/safe house/);
  };
  exitHome();
  // Exercise actual compiled UI/button wiring for both character permutations.
  for(const index of [0,1]){
    state.zombies=[];state.cats[index].health=0;frame();
    assert.equal(state.status,'grief');
    const button=element('#continue-run');
    assert.equal(button.hidden,false);assert.equal(element('#overlay').hidden,false);
    assert.equal(button.textContent,'Continue as '+state.cats[1-index].name);
    const writes=button.textWrites,pausedAt=state.elapsed;
    for(let i=0;i<240;i++)frame();
    assert.equal(button.textWrites,writes,'button label must not be replaced during pointer interaction');
    assert.equal(state.elapsed,pausedAt);assert.equal(state.bodies[0].age,0);
    button.handlers.click({preventDefault(){}});
    assert.equal(state.status,'playing');assert.equal(element('#overlay').hidden,true);
    assert.equal(button.hidden,true);assert.equal(state.leader,state.cats[1-index]);
    const initialX=state.leader.x;
    for(const fn of windowEvents.keydown||[])fn({key:'d',preventDefault(){}});
    for(let i=0;i<8;i++)frame();
    for(const fn of windowEvents.keyup||[])fn({key:'d'});
    assert.ok(state.leader.x>initialX,'survivor moves following Continue click');
    for(let i=0;i<91;i++)frame();
    assert.equal(state.bodies[0].reanimated,false,'4.95 seconds after Continue');
    frame();assert.equal(state.bodies[0].reanimated,true,'5 seconds after Continue');
    element('#main-menu').handlers.click();
    assert.equal(element('#title-screen').hidden,false);
    if(index===0){element('#start-game').handlers.click();exitHome();}
  }
});
