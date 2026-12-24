import { CONFIG } from './config.js';
import { distance, inRect, clearSight, steer, surfaceStep } from './collision.js';
import { sameElevation, rampWaypoint } from './elevation.js';
import { updateZombieFacing } from './actors.js';

const humanRules = CONFIG.human;
// Detection still triggers full-speed flight at 150px. Reserve sharp local
// evasive detours for nearby threats, so distant pursuit cannot indefinitely
// push an actor away from its authored exit route.
const humanDetourThreatRange = 50;

/** NPC records are separate from the player party; only active cats and living humans have mutual contact. */
export function createHumans(level) {
  return (level.humans||[]).map(spawn=>({
    ...spawn, route:spawn.route.map(point=>({...point})), waypoint:0,
    state:'living',health:humanRules.health,bridgeId:null,dir:0,facing:0,phase:0,mode:'idle',
    threatTime:0,threatVector:null,turnAge:0,stalled:0,detour:null
  }));
}

function canReachPoint(level,h,point,contacts) {
  const gap=distance(h,point),steps=Math.max(1,Math.ceil(gap/4));
  // Probe the intervening ground, not just the endpoint; no route may skip a wall.
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    const step=surfaceStep(level,h,h.x+(point.x-h.x)*t,h.y+(point.y-h.y)*t,humanRules.radius,contacts);
    if(!step||step.bridgeId!==(h.bridgeId??null))return false;
  }
  return true;
}

/** Prefer heading away from nearby threats while still making progress to the exit.
 * Bounded candidates and short committed detours avoid rapid reconsideration. */
function escapeDetour(level,h,goal,away,contacts) {
  const angle=Math.atan2(goal.y-h.y,goal.x-h.x);
  const gx=Math.cos(angle),gy=Math.sin(angle);
  let best=null,bestScore=-Infinity;
  for(const offset of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4,Math.PI]){
    const dx=Math.cos(angle+offset),dy=Math.sin(angle+offset);
    const point={x:h.x+dx*32,y:h.y+dy*32,bridgeId:h.bridgeId};
    if(!canReachPoint(level,h,point,contacts))continue;
    const score=dx*gx+dy*gy+(away?1.8*(dx*away.x+dy*away.y):0);
    if(score>bestScore){bestScore=score;best=point;}
  }
  return best;
}

export function updateHuman(level,h,zombies,dt,contacts=[]) {
  if(h.state!=='living'||h.health<=0)return;
  const exit=level.humanExits[h.exit];
  if(!h.bridgeId&&inRect(h,exit)){h.state='escaped';h.mode='idle';return;}
  if(dt<=0)return;
  h.hit=Math.max(0,(h.hit||0)-dt);
  const threats=zombies.filter(z=>distance(h,z)<=humanRules.sightRange&&clearSight(level,h,z));
  if(threats.length){
    let x=0,y=0;
    for(const z of threats){
      const gap=Math.max(1,distance(h,z));
      const weight=1/gap;
      x+=(h.x-z.x)/gap*weight;y+=(h.y-z.y)/gap*weight;
    }
    const magnitude=Math.hypot(x,y);
    h.threatVector=magnitude>1e-9?{x:x/magnitude,y:y/magnitude}:null;
    h.threatTime=humanRules.threatMemory;
    h.nearestThreatDistance=Math.min(...threats.map(z=>distance(h,z)));
  }else{
    h.threatTime=Math.max(0,h.threatTime-dt);
    if(h.threatTime<=1e-9){h.threatTime=0;h.threatVector=null;h.nearestThreatDistance=Infinity;}
  }
  const fleeing=h.threatTime>0;
  if(h.wasFleeing!==fleeing){h.detour=null;h.avoidHeading=null;h.wasFleeing=fleeing;}
  // Keep authored waypoints in order unless a later one is directly reachable.
  while(h.waypoint<h.route.length-1&&distance(h,h.route[h.waypoint])<=2)h.waypoint++;
  let goal=h.route[h.waypoint];
  if(h.bridgeId){goal=rampWaypoint(level,h,{...goal,bridgeId:null},humanRules.radius);h.detour=null;}
  else {
    // A cat may stand directly on a waypoint. A later statically reachable
    // waypoint remains valid; dynamic steering handles the cat on the way there.
    if(h.waypoint<h.route.length-1&&contacts.some(cat=>sameElevation(h,cat)&&distance(cat,goal)<20)){
      for(let i=h.route.length-1;i>h.waypoint;i--){
        if(canReachPoint(level,h,h.route[i],[])){h.waypoint=i;goal=h.route[i];h.detour=null;h.avoidHeading=null;break;}
      }
    }
    if(h.stalled>=.75){
      for(let i=h.route.length-1;i>h.waypoint;i--){
        if(canReachPoint(level,h,h.route[i],contacts)){h.waypoint=i;goal=h.route[i];break;}
      }
      h.detour=null;h.avoidHeading=null;
    }
    if(h.detour&&(distance(h,h.detour.point)<=2||h.detour.remaining<=0||!canReachPoint(level,h,h.detour.point,contacts)))h.detour=null;
    const gap=distance(h,goal);
    const againstThreat=fleeing&&h.threatVector&&h.nearestThreatDistance<=humanDetourThreatRange&&gap>1&&
      ((goal.x-h.x)*h.threatVector.x+(goal.y-h.y)*h.threatVector.y)/gap<-.2;
    if(!h.detour&&(h.stalled>=.75||againstThreat)){
      const point=escapeDetour(level,h,goal,fleeing?h.threatVector:null,contacts);
      if(point){h.detour={point,remaining:.45};h.avoidHeading=null;}
      h.stalled=0;
    }
    if(h.detour){goal=h.detour.point;h.detour.remaining-=dt;}
  }
  const speed=fleeing?humanRules.fleeSpeed:humanRules.walkSpeed;
  const x=h.x,y=h.y;
  steer(level,h,goal,speed,dt,humanRules.radius,true,contacts);
  const dx=h.x-x,dy=h.y-y,travel=Math.hypot(dx,dy);
  updateZombieFacing(h,dx,dy,dt);
  h.mode=travel>1e-6?(fleeing?'flee':'walk'):'idle';
  h.phase+=travel/speed*(fleeing?12:7);
  h.stalled=travel>.01?0:h.stalled+dt;
  if(!h.bridgeId&&inRect(h,exit)){h.state='escaped';h.mode='idle';}
}

/** Damage is centralized so a lethal hit immediately invalidates the target. */
export function damageHuman(h,amount) {
  if(h.state!=='living'||!Number.isFinite(amount)||amount<=0)return false;
  h.health=Math.max(0,h.health-amount);
  h.hit=h.health>0?.25:0;
  if(h.health===0){h.state='injured';h.turnAge=0;h.mode='idle';h.dir=h.facing??h.dir;h.detour=null;h.avoidHeading=null;}
  return true;
}

export function humanIsTransforming(h){return h.state==='injured'||h.state==='turning';}

/** Only previously incapacitated actors age; append after the enemy loop.
 * The inactive human record and hostile actor never render or act simultaneously. */
export function advanceHumanTransformations(humans,zombies,dt) {
  for(const h of humans){
    if(!humanIsTransforming(h))continue;
    h.turnAge=Math.min(humanRules.conversionTime,h.turnAge+Math.max(0,dt));
    if(h.turnAge+1e-8>=humanRules.conversionTime){
      h.turnAge=humanRules.conversionTime;h.state='turned';
      const {x,y,bridgeId,dir}=h;
      zombies.push({humanId:h.id,visualVariant:h.id+'Converted',x,y,bridgeId,
        home:{x,y,bridgeId},dir,facing:dir,phase:0,clock:0,cooldown:0,alerted:false,alertedCat:false});
    }else if(h.turnAge+1e-8>=humanRules.injuredTime)h.state='turning';
  }
}
