/** Bridge geometry and layer transitions. Ground collision remains independent. */
export const sameElevation = (a,b) => (a.bridgeId ?? null)===(b.bridgeId ?? null);

export function bridgeBounds(bridge,radius=10) {
  const top=Math.min(...bridge.ramps.map(r=>r.y),bridge.deck.y);
  const bottom=Math.max(...bridge.ramps.map(r=>r.y+r.h),bridge.deck.y+bridge.deck.h);
  // Match the visible asphalt edges. The ramp's open ends are at the
  // actual painted seam, not a radius-expanded invisible end wall.
  const edge=Math.max(12,radius);
  return {left:bridge.deck.x+edge,right:bridge.deck.x+bridge.deck.w-edge,
    north:top,south:bottom,center:bridge.deck.x+bridge.deck.w/2};
}

/**
 * The rectangular ramp supports are solid from the sides, but their end
 * faces are open at the two approaches. Ground actors may move sideways
 * right up to the seam without hitting an invisible radius-expanded wall.
 */
export function openRampFaces(level,y){
  const ignored=new Set();
  for(const bridge of level.overpasses||[]){
    const b=bridgeBounds(bridge);
    if(y<=b.north)ignored.add(bridge.ramps.find(r=>r.y===b.north));
    if(y>=b.south)ignored.add(bridge.ramps.find(r=>r.y+r.h===b.south));
  }
  return ignored;
}

/** Crossing the north/south approach is the only way to change layers. */
export function bridgeStep(level,actor,x,y,radius) {
  const bridges=level.overpasses||[];
  const current=bridges.find(b=>b.id===actor.bridgeId);
  if(current){
    const b=bridgeBounds(current,radius);
    if(x<b.left||x>b.right)return {allowed:false};
    return {allowed:true,bridgeId:y<b.north||y>b.south?null:current.id};
  }
  for(const bridge of bridges){
    const b=bridgeBounds(bridge,radius);
    if(x<b.left||x>b.right||y<b.north||y>b.south)continue;
    if((actor.y<=b.north&&y>actor.y)||(actor.y>=b.south&&y<actor.y))
      return {allowed:true,bridgeId:bridge.id};
  }
  return {allowed:true,bridgeId:null};
}

/** Guide an actor to the appropriate ramp when following across elevations. */
export function rampWaypoint(level,actor,target,radius=10) {
  if(sameElevation(actor,target))return target;
  const bridge=(level.overpasses||[]).find(b=>b.id===(actor.bridgeId??target.bridgeId));
  if(!bridge)return target;
  const b=bridgeBounds(bridge,radius);
  const north=(actor.bridgeId?target.y:actor.y)<(b.north+b.south)/2;
  const outside=north?b.north-4:b.south+4;
  if(actor.bridgeId)return {x:b.center,y:outside,bridgeId:null};
  // If underneath the structure, first go around the ramp's solid side.
  if(north?actor.y>b.north:actor.y<b.south){
    const side=actor.x<b.center?bridge.deck.x-radius-10:bridge.deck.x+bridge.deck.w+radius+10;
    if(Math.abs(actor.x-side)>4)return {x:side,y:actor.y,bridgeId:null};
    return {x:side,y:outside,bridgeId:null};
  }
  // Get centered beyond the ramp before attempting the climb.
  if(Math.abs(actor.x-b.center)>8)return {x:b.center,y:outside,bridgeId:null};
  return {x:b.center,y:north?b.north+24:b.south-24,bridgeId:bridge.id};
}
