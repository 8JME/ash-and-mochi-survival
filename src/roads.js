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

/**
 * A continuous visual boundary for the solid ramp and deck sides. Keep the
 * rail on the curb and the retaining face outside asphalt, so both entrances
 * remain visibly open. Ramp faces taper toward ground level.
 */
function drawBridgeRails(ctx,segment,rampDirection=0){
  const {x,y,w,h}=segment;
  if(rampDirection){
    for(let offset=0;offset<h;offset+=4){
      const progress=rampDirection>0?(offset+4)/h:1-offset/h;
      const depth=Math.max(3,Math.round(6*progress));
      ctx.fillStyle='#303b36';
      ctx.fillRect(x-depth,y+offset,depth,Math.min(4,h-offset));
      ctx.fillRect(x+w,y+offset,depth,Math.min(4,h-offset));
    }
  }else{
    ctx.fillStyle='#303b36';ctx.fillRect(x-3,y,3,h);ctx.fillRect(x+w,y,4,h);
  }
  // The side rails are continuous along the complete raised structure, not
  // just the central deck. Never draw a transverse barrier at a ramp mouth.
  for(const railX of [x+2,x+w-6]){
    ctx.fillStyle='#343d38';ctx.fillRect(railX,y,4,h);
    ctx.fillStyle='#c1c4af';ctx.fillRect(railX,y,2,h);
    ctx.fillStyle='#757e72';
    const first=Math.ceil((y-8)/14)*14+8;
    for(let py=first;py<y+h;py+=14)ctx.fillRect(railX+1,py,3,Math.min(3,y+h-py));
  }
}

/**
 * Cast a conspicuous stepped shadow outside both solid ramp edges. The
 * projection widens toward the deck and is strongest on the right, matching
 * the existing bridge shadow. Nothing covers the open road surface.
 */
function drawRampShadow(ctx,r,towardSouth){
  for(let offset=0;offset<r.h;offset+=4){
    const height=Math.min(4,r.h-offset);
    const progress=towardSouth?(offset+height)/r.h:1-offset/r.h;
    const left=Math.round(8+7*progress),right=Math.round(12+14*progress);
    ctx.fillStyle='#202a2580';
    ctx.fillRect(r.x-left,r.y+offset,left,height);
    ctx.fillStyle='#202a25a0';
    ctx.fillRect(r.x+r.w,r.y+offset,right,height);
  }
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
  // Ramps have solid side-support collision too. Render those same sides as
  // retaining walls/rails, instead of visually disguising them as open grass.
  for(const r of bridge.ramps){
    drawRampShadow(ctx,r,r.y<d.y);
    drawBridgeRoadSurface(ctx,r);
  }
}

/** Elevated foreground deck: occlude ground actors, fade when a cat is underneath. */
export function drawBridgeDeck(ctx,bridge,cats) {
  const d=bridge.deck;
  const fade=cats.some(cat=>underBridge(cat,bridge));
  // Foreground rails always extend to the ramp mouths, even when the
  // deck itself fades for a cat underneath. This also makes the ramp
  // barriers visible in front of ground-level actors.
  for(const r of bridge.ramps)drawBridgeRails(ctx,r,r.y<d.y?1:-1);
  ctx.save();
  ctx.globalAlpha=fade?.23:1;
  drawBridgeRoadSurface(ctx,d);
  drawBridgeRails(ctx,d);
  ctx.restore();
  if(fade){
    ctx.fillStyle='#e1e5c3';ctx.font='bold 10px monospace';ctx.textAlign='center';
    ctx.fillText('UNDERPASS',d.x+d.w/2,d.y+8);
  }
}
