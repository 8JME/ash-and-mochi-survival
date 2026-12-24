import { bridgeStep, sameElevation, openRampFaces } from './elevation.js';

/** Geometry and movement helpers; no rendering or input dependencies. */
export function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function inRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w &&
         point.y >= rect.y && point.y <= rect.y + rect.h;
}
export function blocked(level, x, y, radius = 10, ignored = null) {
  if (x < radius || y < radius || x > level.width - radius || y > level.height - radius) return true;
  return level.obstacles.some(o => {
    if(ignored?.has(o))return false;
    const closestX = Math.max(o.x, Math.min(x, o.x + o.w));
    const closestY = Math.max(o.y, Math.min(y, o.y + o.h));
    return Math.hypot(x - closestX, y - closestY) < radius;
  });
}
/** Dynamic contact is opt-in, strictly on the destination layer. Use a swept
 * circle for probes as well as movement; overlapping spawns may separate but
 * must never move deeper into contact. No actor is displaced by another. */
function clearContacts(actor,x,y,bridgeId,radius,contacts) {
  const dx=x-actor.x,dy=y-actor.y,lengthSq=dx*dx+dy*dy;
  for(const other of contacts){
    if(other===actor||(other.bridgeId??null)!==(bridgeId??null))continue;
    const r=radius+(other.collisionRadius??10),limit=r*r;
    const ox=actor.x-other.x,oy=actor.y-other.y;
    const end=(ox+dx)**2+(oy+dy)**2;
    if(!sameElevation(actor,other)){if(end<limit-1e-8)return false;continue;}
    const start=ox*ox+oy*oy,dot=ox*dx+oy*dy;
    if(start<limit-1e-8){if(dot< -1e-8)return false;continue;}
    const t=lengthSq?Math.max(0,Math.min(1,-dot/lengthSq)):0;
    if((ox+t*dx)**2+(oy+t*dy)**2<limit-1e-8)return false;
  }
  return true;
}
/** Check an actor's intended step on the correct surface, without mutating it. */
export function surfaceStep(level,actor,x,y,radius=10,contacts=[]) {
  if(x<radius||y<radius||x>level.width-radius||y>level.height-radius)return null;
  const step=bridgeStep(level,actor,x,y,radius);
  if(!step.allowed||(!step.bridgeId&&blocked(level,x,y,radius,openRampFaces(level,y))))return null;
  return clearContacts(actor,x,y,step.bridgeId,radius,contacts)?step:null;
}
function moveOnSurface(level,actor,x,y,radius,contacts) {
  const step=surfaceStep(level,actor,x,y,radius,contacts);
  if(step){actor.x=x;actor.y=y;actor.bridgeId=step.bridgeId;}
}
/** Resolve each axis independently so actors slide along walls instead of sticking. */
export function moveActor(level, actor, dx, dy, speed, dt, radius = 10, contacts = []) {
  const magnitude = Math.hypot(dx, dy);
  if (!magnitude) return false;
  dx /= magnitude; dy /= magnitude;
  const nx = actor.x + dx * speed * dt;
  const ny = actor.y + dy * speed * dt;
  const beforeX = actor.x, beforeY = actor.y;
  moveOnSurface(level,actor,nx,actor.y,radius,contacts);
  moveOnSurface(level,actor,actor.x,ny,radius,contacts);
  if (actor.x !== beforeX || actor.y !== beforeY) {
    actor.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
    return true;
  }
  return false;
}
/**
 * Segment/rectangle intersection (slab method). Continuous geometry prevents
 * even a thin barrier from being skipped between discrete line-of-sight samples.
 */
export function clearSight(level, a, b) {
  if(!sameElevation(a,b))return false;
  if(a.bridgeId)return true; // Raised corridor is free of ground obstacles.
  for (const o of level.obstacles) {
    let near = 0, far = 1;
    for (const [origin, delta, min, max] of [
      [a.x, b.x - a.x, o.x - 3, o.x + o.w + 3],
      [a.y, b.y - a.y, o.y - 3, o.y + o.h + 3]
    ]) {
      if (Math.abs(delta) < 1e-9) {
        if (origin < min || origin > max) { near = 1; far = 0; break; }
      } else {
        const t1 = (min - origin) / delta, t2 = (max - origin) / delta;
        near = Math.max(near, Math.min(t1, t2));
        far = Math.min(far, Math.max(t1, t2));
      }
      if (near > far) break;
    }
    if (near <= far) return false;
  }
  return true;
}
/** Choose a clear local direction toward a target, with simple obstacle avoidance. */
export function steer(level, actor, target, speed, dt, radius = 10, arrive = false, contacts = []) {
  // Arrival steering is used by undead cats and human patrols: never step beyond the destination,
  // or look past a nearby target into a wall when that target is reachable.
  const gap = distance(actor, target);
  if (dt <= 0 || (arrive && gap < 1e-6)) return false;
  if (arrive) speed = Math.min(speed, gap / dt);
  const angle = Math.atan2(target.y - actor.y, target.x - actor.x);
  const probe = Math.max(18, speed * dt + radius);
  const lookAhead = arrive ? Math.min(probe, gap) : probe;
  // Briefly commit to a clear avoidance heading rather than reconsidering
  // left/right every frame at a corner. A blocked route is abandoned immediately.
  const nearContact=contacts.some(other=>sameElevation(actor,other)&&distance(actor,other)<radius+(other.collisionRadius??10)+probe);
  // Tight passages can be passable even when the full lookahead reaches a wall.
  // Retain the actual step check and try a shorter probe only near dynamic contacts.
  const canSteer=(dx,dy,length)=>surfaceStep(level,actor,actor.x+dx*length,actor.y+dy*length,radius,contacts);
  if (arrive && actor.avoidHeading) {
    const heading = actor.avoidHeading;
    heading.remaining -= dt;
    if (heading.remaining > 0 &&
        (canSteer(heading.dx,heading.dy,lookAhead)||
          (nearContact&&canSteer(heading.dx,heading.dy,Math.min(lookAhead,speed*dt)))) &&
        moveActor(level, actor, heading.dx, heading.dy, speed, dt, radius, contacts)) return true;
    actor.avoidHeading = null;
  }
  for (const offset of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2]) {
    const dx = Math.cos(angle + offset), dy = Math.sin(angle + offset);
    if (surfaceStep(level,actor,actor.x+dx*lookAhead,actor.y+dy*lookAhead,radius,contacts)) {
      const moved = moveActor(level, actor, dx, dy, speed, dt, radius, contacts);
      if (arrive && moved && offset !== 0) actor.avoidHeading = {dx,dy,remaining:.30};
      if (moved || !arrive) return moved;
    }
  }
  if(nearContact){
    const short=Math.min(lookAhead,speed*dt);
    for(const offset of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4,Math.PI]){
      const dx=Math.cos(angle+offset),dy=Math.sin(angle+offset);
      if(canSteer(dx,dy,short)&&moveActor(level,actor,dx,dy,speed,dt,radius,contacts)){
        if(arrive&&offset!==0)actor.avoidHeading={dx,dy,remaining:.30};
        return true;
      }
    }
  }
  return false;
}
