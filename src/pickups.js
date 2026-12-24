import { blocked, distance, inRect } from './collision.js';
import { sameElevation } from './elevation.js';
import { CONFIG } from './config.js';

/** A health pickup is relocated only after its cooldown, never while available. */
export const HEALTH_RESPAWN_SECONDS=30;
const SPAWN_CLEARANCE=18;

/** Avoid solid scenery, the safe house, bridge occlusion and occupied areas. */
export function validHealthSpawn(level,point,item,pickups,actors) {
  return !blocked(level,point.x,point.y,SPAWN_CLEARANCE) &&
    !inRect(point,level.safeZone) &&
    !(level.overpasses||[]).some(b=>inRect(point,{x:b.deck.x-18,y:b.deck.y-18,w:b.deck.w+36,h:b.deck.h+36})) &&
    distance(point,item)>40 &&
    !pickups.some(p=>p!==item&&!p.collected&&distance(p,point)<38) &&
    !actors.some(a=>distance(a,point)<38);
}

/** Random attempts first; randomized grid fallback avoids an unbounded retry loop. */
export function findHealthSpawn(level,item,pickups,actors,random=Math.random) {
  const valid=p=>validHealthSpawn(level,p,item,pickups,actors);
  for(let i=0;i<128;i++){
    const p={x:Math.round(SPAWN_CLEARANCE+random()*(level.width-2*SPAWN_CLEARANCE)),
      y:Math.round(SPAWN_CLEARANCE+random()*(level.height-2*SPAWN_CLEARANCE))};
    if(valid(p))return p;
  }
  const candidates=[];
  for(let y=SPAWN_CLEARANCE;y<level.height-SPAWN_CLEARANCE;y+=24)
    for(let x=SPAWN_CLEARANCE;x<level.width-SPAWN_CLEARANCE;x+=24)
      if(valid({x,y}))candidates.push({x,y});
  return candidates.length?candidates[Math.floor(random()*candidates.length)]:null;
}

export function updatePickups(state,random=Math.random) {
  const {level,pickups,elapsed}=state;
  for(const item of pickups){
    if(item.kind==='health'&&item.collected&&elapsed+1e-8>=item.respawnAt){
      const physicalHumans=(state.humans||[]).filter(h=>h.state==='living'||h.state==='injured'||h.state==='turning');
      const point=findHealthSpawn(level,item,pickups,[...state.cats,...state.zombies,...physicalHumans],random);
      if(point)Object.assign(item,point,{collected:false,collectedBy:null,respawnAt:null,bridgeId:null});
      // If no valid position exists, retry on a subsequent gameplay frame.
    }
    if(item.collected)continue;
    const cat=state.controllable.find(c=>sameElevation(c,item)&&distance(item,c)<22&&
      (item.kind!=='health'||c.health<CONFIG.cat.health));
    if(!cat)continue;
    item.collected=true;item.collectedBy=cat.name;
    if(item.kind==='health'){
      cat.health=Math.min(CONFIG.cat.health,cat.health+35);
      item.respawnAt=elapsed+HEALTH_RESPAWN_SECONDS;
    } else state.score+=100;
  }
}
