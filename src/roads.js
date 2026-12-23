/** Road geometry and shared palette: ground, ramps and deck use one road style. */
export const ROAD_STYLE=Object.freeze({
  curb:'#9a9b85',asphalt:'#414746',paint:'#888666',curbWidth:12,
  dashLength:25,dashSpacing:55,dashOffset:12
});

export function rectanglesOverlap(a,b) {
  return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
}

/**
 * Use a world-aligned dash pattern, clipping partial dashes at segment ends.
 * This keeps lane paint continuous across adjacent road, ramp and deck pieces.
 * At ground junctions the paint still stops before perpendicular asphalt.
 */
export function laneMarkings(roads, road) {
  const horizontal=road.axis==='horizontal';
  const start=horizontal?road.x:road.y;
  const end=start+(horizontal?road.w:road.h);
  const {dashLength,dashSpacing,dashOffset}=ROAD_STYLE;
  const marks=[];
  for(let offset=dashOffset+Math.floor((start-dashOffset)/dashSpacing)*dashSpacing;offset<end;offset+=dashSpacing){
    const from=Math.max(start,offset),to=Math.min(end,offset+dashLength);
    if(to<=from)continue;
    const mark=horizontal?
      {x:from,y:road.y+road.h/2-1,w:to-from,h:2}:
      {x:road.x+road.w/2-1,y:from,w:2,h:to-from};
    if(!roads.some(other=>other!==road && other.axis!==road.axis && rectanglesOverlap(mark,other)))marks.push(mark);
  }
  return marks;
}

/** Any ground-level cat within the overhead structure needs a see-through deck. */
export function underBridge(point,bridge) {
  const d=bridge.deck;
  return !point.bridgeId && point.x>=d.x-12 && point.x<=d.x+d.w+12 &&
    point.y>=d.y && point.y<=d.y+d.h;
}

function roadBox(ctx,r,color){ctx.fillStyle=color;ctx.fillRect(r.x,r.y,r.w,r.h);}
function drawAsphalt(ctx,r){
  const h=r.axis==='horizontal',c=ROAD_STYLE.curbWidth;
  roadBox(ctx,{x:r.x+(h?0:c),y:r.y+(h?c:0),w:r.w-(h?0:2*c),h:r.h-(h?2*c:0)},ROAD_STYLE.asphalt);
}

/** Keep all junctions on one plane: curbs first, all asphalt next, then paint. */
export function drawGroundRoads(ctx,roads) {
  for(const road of roads)roadBox(ctx,road,ROAD_STYLE.curb);
  for(const road of roads)drawAsphalt(ctx,road);
  for(const road of roads)for(const mark of laneMarkings(roads,road))roadBox(ctx,mark,ROAD_STYLE.paint);
}

/** The bridge segments reuse the exact same surface, width and dash pattern. */
export function drawBridgeRoadSurface(ctx,segment){
  const road={...segment,axis:'vertical'};
  drawGroundRoads(ctx,[road]);
}

/** Ground shadow and concrete pillars are drawn before the actors. */
export function drawBridgeBase(ctx,bridge) {
  const d=bridge.deck;
  // Offset shadow indicates height without drawing a dark strip across the road.
  ctx.fillStyle='#202a2588';ctx.fillRect(d.x+8,d.y+12,d.w+12,d.h);
  for(const p of bridge.piers){
    ctx.fillStyle='#393f3b';ctx.fillRect(p.x+4,p.y+4,p.w,p.h);
    ctx.fillStyle='#828579';ctx.fillRect(p.x,p.y,p.w,p.h);
    ctx.fillStyle='#b7b7a2';ctx.fillRect(p.x,p.y,4,p.h);
  }
  // Identical asphalt and curbs at both ramp entrances; only the rails and
  // underside shadows distinguish the raised part of the roadway.
  for(const r of bridge.ramps)drawBridgeRoadSurface(ctx,r);
}

/** Elevated foreground deck: occlude ground actors, fade when a cat is underneath. */
export function drawBridgeDeck(ctx,bridge,cats) {
  const d=bridge.deck;
  const fade=cats.some(cat=>underBridge(cat,bridge));
  ctx.save();
  ctx.globalAlpha=fade?.23:1;
  // Narrow projected side faces remain outside the driving surface.
  ctx.fillStyle='#303b36';ctx.fillRect(d.x-3,d.y,3,d.h);ctx.fillRect(d.x+d.w,d.y,4,d.h);
  drawBridgeRoadSurface(ctx,d);
  // Guardrails sit on the curbs, never interrupting the asphalt or its joins.
  for(const x of [d.x+2,d.x+d.w-6]){
    ctx.fillStyle='#343d38';ctx.fillRect(x,d.y,4,d.h);
    ctx.fillStyle='#c1c4af';ctx.fillRect(x,d.y,2,d.h);
    ctx.fillStyle='#757e72';
    for(let y=d.y+8;y<d.y+d.h;y+=14)ctx.fillRect(x+1,y,3,3);
  }
  ctx.restore();
  if(fade){
    ctx.fillStyle='#e1e5c3';ctx.font='bold 10px monospace';ctx.textAlign='center';
    ctx.fillText('UNDERPASS',d.x+d.w/2,d.y+8);
  }
}
