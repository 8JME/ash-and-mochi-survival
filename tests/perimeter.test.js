import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLevel} from '../src/level.js';
import {blocked,clearSight,distance,inRect,moveActor} from '../src/collision.js';
import {makeWorldCanvas} from '../src/world-renderer.js';
import {Renderer} from '../src/renderer.js';
import {rectanglesOverlap,ROAD_STYLE} from '../src/roads.js';

test('asymmetric perimeter walls, fences, roadblocks and outbuildings are solid while exits and spawns are clear',()=>{
  const level=createLevel(),outbuildings=level.houses.filter(h=>h.perimeter);
  assert.equal(outbuildings.length,2);
  assert.deepEqual(new Set(level.boundaries.map(b=>b.kind)),new Set(['brick','fence','roadblock']));
  for(const b of [...level.boundaries,...outbuildings]){
    assert.ok(level.obstacles.includes(b),'visible footprint must be physical');
    assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=level.width&&b.y+b.h<=level.height);
    assert.ok(blocked(level,b.x+b.w/2,b.y+b.h/2));
  }
  for(const p of [...level.spawn,...level.backyardSpawns,...level.pickups,...level.zombies,...level.humans])
    assert.equal(blocked(level,p.x,p.y),false,JSON.stringify(p));
  assert.ok(blocked(level,40,780),'former western exit is blocked');
  assert.ok(blocked(level,1680,495),'former eastern exit is blocked');
  for(const e of Object.values(level.humanExits)){
    assert.equal(blocked(level,e.x+e.w/2,e.y+e.h/2),false);
  }
  const west={x:95,y:805};
  for(let i=0;i<30;i++)moveActor(level,west,-1,0,100,.05);
  assert.ok(west.x>=77,'western road barrier stops all movement');
  assert.equal(clearSight(level,{x:1645,y:472},{x:1712,y:472}),false,'brick wall obeys existing sight rules');
});

test('all neighborhood obstacles respect grass-lot and asphalt-only street separation',()=>{
  const level=createLevel();
  const roads=[...level.roads,...level.overpasses.flatMap(b=>[b.deck,...b.ramps])];
  const asphalt=level.roads.map(r=>r.axis==='horizontal'?
    {x:r.x,y:r.y+ROAD_STYLE.curbWidth,w:r.w,h:r.h-2*ROAD_STYLE.curbWidth}:
    {x:r.x+ROAD_STYLE.curbWidth,y:r.y,w:r.w-2*ROAD_STYLE.curbWidth,h:r.h});
  const inside=(a,b)=>a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h;
  const property=level.boundaries.filter(b=>b.zone==='lot');
  const streets=level.boundaries.filter(b=>b.zone==='street');
  assert.equal(property.length+streets.length,level.boundaries.length,'each perimeter obstacle must have a terrain role');
  for(const p of [...level.houses,level.safeHouse,...property])
    assert.ok(roads.every(r=>!rectanglesOverlap(r,p)),JSON.stringify(p)+' must be on grass');
  for(const b of [...level.vehicles,...level.barriers,...streets])
    assert.ok(asphalt.some(r=>inside(b,r)),JSON.stringify(b)+' must be within street asphalt');
  for(const b of streets){
    const shadow={...b,x:b.x+3,y:b.y+4};
    assert.ok(asphalt.some(r=>inside(shadow,r)),'street barrier shadow stays on asphalt');
    const separation={x:b.x-12,y:b.y-12,w:b.w+24,h:b.h+24};
    assert.ok(property.every(p=>!rectanglesOverlap(p,separation)),'separate roadblock from lot boundary');
  }
  for(const b of property)
    assert.ok(roads.every(r=>!rectanglesOverlap(r,{...b,x:b.x+3,y:b.y+4})),'lot wall shadow stays off road');
  const west=streets.find(b=>b.barbed);
  assert.ok(west&&west.x>26&&west.y>=430&&west.y+west.h<=514,'standalone brick and wire at marked west street');
  assert.ok(blocked(level,west.x+west.w/2,470));
  const actor={x:95,y:470};
  for(let i=0;i<30;i++)moveActor(level,actor,-1,0,100,.05);
  assert.ok(actor.x>=west.x+west.w+10-1e-8);
  assert.ok(level.humanExits.west.y+level.humanExits.west.h<418,'human exit lies north on grass');
});

test('authored human routes have clearance at every segment, are longer and end at the new exits',()=>{
  const level=createLevel(),formerLengths={blueJacket:390,gray:430,olive:655,burgundy:520};
  for(const h of level.humans){
    let length=0,from=h;
    for(const to of h.route){
      const gap=distance(from,to),steps=Math.ceil(gap/3);
      length+=gap;
      for(let i=0;i<=steps;i++){
        const t=i/steps;
        assert.equal(blocked(level,from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t),false,h.id+' route segment');
      }
      from=to;
    }
    assert.ok(inRect(from,level.humanExits[h.exit]));
    assert.ok(length>formerLengths[h.id]+140,h.id+' must have a real detour');
  }
});

test('cached canvas and minimap render all boundary footprints with distinct materials',()=>{
  const level=createLevel(),calls=[];
  const ctx={fillStyle:'',fillRect(x,y,w,h){calls.push([this.fillStyle,x,y,w,h]);},
    save(){},restore(){},fillText(){},setLineDash(){},strokeRect(){}};
  const oldDocument=globalThis.document;
  try{
    globalThis.document={createElement:()=>({getContext:()=>ctx})};
    const canvas=makeWorldCanvas(level);
    assert.equal(canvas.width,level.width);assert.equal(canvas.height,level.height);
  }finally{
    if(oldDocument===undefined)delete globalThis.document;
    else globalThis.document=oldDocument;
  }
  const colors={brick:'#79574c',fence:'#756d55',roadblock:'#a59d84'};
  for(const b of level.boundaries)assert.ok(calls.some(([color,x,y,w,h])=>
    color===colors[b.kind]&&x===b.x&&y===b.y&&w===b.w&&h===b.h),b.kind);
  const wire=level.boundaries.find(b=>b.barbed);
  assert.ok(calls.some(([color,x,y,w,h])=>color==='#c5c4ae'&&x>=wire.x&&x<wire.x+wire.w&&y===wire.y&&h===wire.h),'visible wire strands');
  assert.ok(calls.some(([color,x,y])=>color==='#d2cbb8'&&x>=wire.x&&x<wire.x+wire.w&&y>=wire.y&&y<wire.y+wire.h),'visible barbs');
  calls.length=0;
  const canvas={width:768,height:432};
  Renderer.prototype.minimap.call({ctx,canvas},{level,pickups:[],cats:[]});
  for(const b of level.boundaries)assert.ok(calls.some(([color,x,y,w,h])=>
    color==='#887c68'&&x===632+b.x*128/level.width&&y===8+b.y*71/level.height&&w>=1&&h>=1));
});
