/** Story state is separate from AI and collision. Spirits are visual entities,
 * while reanimated physical bodies use the normal hostile zombie AI. */
import { distance } from './collision.js';
export const REANIMATION_DELAY=5;
export const FAREWELL_DURATION=6;

export function createDeathEntities(cat) {
  cat.life='dead';cat.health=0;cat.mode='idle';
  return {
    body:{name:cat.name,x:cat.x,y:cat.y,bridgeId:cat.bridgeId,dir:cat.dir,phase:0,age:0,reanimated:false},
    ghost:{name:cat.name,x:cat.x,y:cat.y,dir:cat.dir,phase:0,mode:'idle',departed:false}
  };
}

/** Advance only during gameplay/final farewell, never while the loss prompt pauses time. */
export function advanceBodies(bodies,zombies,dt) {
  for(const body of bodies){
    if(body.reanimated)continue;
    body.age+=dt;
    if(body.age+1e-8<REANIMATION_DELAY)continue;
    body.reanimated=true;
    zombies.push({name:body.name,catName:body.name,x:body.x,y:body.y,bridgeId:body.bridgeId,home:{x:body.x,y:body.y,bridgeId:body.bridgeId},
      dir:body.dir,facing:body.dir,phase:0,mode:'walk',clock:0,cooldown:0,alerted:false});
  }
}

/** A spirit has no physics, collisions, targetability, or pickup logic. */
export function followGhost(ghost,leader,dt) {
  if(!leader||ghost.departed)return;
  const target={x:leader.x+(ghost.name==='Ash'?-32:32),y:leader.y-24};
  const gap=distance(ghost,target);
  if(gap<2)return;
  const step=Math.min(1,dt*4);
  ghost.x+=(target.x-ghost.x)*step;ghost.y+=(target.y-ghost.y)*step;
  ghost.dir=leader.dir;ghost.phase+=dt*3;ghost.mode='idle';
}

/** The final spirit departure lasts long enough for the final body to reanimate. */
export function farewellText(cats) {
  const dead=cats.filter(c=>c.life==='dead'),safe=cats.filter(c=>c.life==='safe');
  if(dead.length===2)return 'Ash & Mochi: We stayed together until the end. Goodbye.';
  const name=dead[0]?.name, survivor=safe[0]?.name;
  // Mochi leaves Ash her favorite treats, as requested by the game's creator.
  if(name==='Mochi'&&survivor==='Ash')return 'Mochi: Ash, you made it. Carry on for both of us. You can have my treats now, so enjoy every bite. I will always be with you.';
  return name+': '+survivor+', you made it. Carry on for both of us. I will always be with you.';
}
