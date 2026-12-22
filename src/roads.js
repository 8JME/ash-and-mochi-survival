/** Road geometry helpers remain independent of canvas for easy regression tests. */
export function rectanglesOverlap(a,b) {
  return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
}

/** Lane paint stops at a perpendicular ground-level street, forming a junction. */
export function laneMarkings(roads, road) {
  const horizontal=road.axis==='horizontal';
  const marks=[];
  const length=horizontal?road.w:road.h;
  for(let offset=12;offset+25<length;offset+=55){
    const mark=horizontal?
      {x:road.x+offset,y:road.y+road.h/2-1,w:25,h:2}:
      {x:road.x+road.w/2-1,y:road.y+offset,w:2,h:25};
    if(!roads.some(other=>other!==road && other.axis!==road.axis && rectanglesOverlap(mark,other))) marks.push(mark);
  }
  return marks;
}

/** Any cat within the overhead structure needs a readable see-through deck. */
export function underBridge(point,bridge) {
  const d=bridge.deck;
  return point.x>=d.x-12 && point.x<=d.x+d.w+12 &&
    point.y>=d.y && point.y<=d.y+d.h;
}

/** Keep all junctions on one plane: curbs first, all asphalt next, then paint. */
export function drawGroundRoads(ctx,roads) {
  const box=(r,color)=>{ctx.fillStyle=color;ctx.fillRect(r.x,r.y,r.w,r.h);};
  for(const road of roads)box(road,'#9a9b85');
  for(const r of roads){
    const h=r.axis==='horizontal';
    box({x:r.x+(h?0:12),y:r.y+(h?12:0),w:r.w-(h?0:24),h:r.h-(h?24:0)},'#414746');
  }
  for(const road of roads)for(const mark of laneMarkings(roads,road))box(mark,'#888666');
}

/** Ground shadow and concrete pillars are drawn before the actors. */
export function drawBridgeBase(ctx,bridge) {
  const d=bridge.deck;
  ctx.fillStyle='#202a2588';ctx.fillRect(d.x+8,d.y+12,d.w+12,d.h);
  for(const p of bridge.piers){
    ctx.fillStyle='#393f3b';ctx.fillRect(p.x+4,p.y+4,p.w,p.h);
    ctx.fillStyle='#828579';ctx.fillRect(p.x,p.y,p.w,p.h);
    ctx.fillStyle='#b7b7a2';ctx.fillRect(p.x,p.y,4,p.h);
  }
  // Ramps are solid approaches at ground level, not a second playable elevation.
  for(const [i,r] of bridge.ramps.entries()){
    ctx.fillStyle='#696e65';ctx.fillRect(r.x,r.y,r.w,r.h);
    for(let y=0;y<r.h;y+=4){
      const t=i===0?y/r.h:1-y/r.h;
      const shade=Math.round(87+t*43);
      ctx.fillStyle='rgb('+shade+','+(shade+3)+','+(shade-4)+')';
      ctx.fillRect(r.x+5,r.y+y,r.w-10,4);
    }
    ctx.fillStyle='#484e49';ctx.fillRect(r.x,r.y,6,r.h);ctx.fillRect(r.x+r.w-6,r.y,6,r.h);
  }
}

/** Elevated foreground deck: occlude ground actors, fade when a cat is underneath. */
export function drawBridgeDeck(ctx,bridge,cats) {
  const d=bridge.deck;
  const fade=cats.some(cat=>underBridge(cat,bridge));
  ctx.save();
  ctx.globalAlpha=fade?.23:1;
  ctx.fillStyle='#262e2a';ctx.fillRect(d.x-5,d.y+5,d.w+10,d.h+9);
  ctx.fillStyle='#b1b4a0';ctx.fillRect(d.x-5,d.y,d.w+10,d.h);
  ctx.fillStyle='#555f5d';ctx.fillRect(d.x+8,d.y,d.w-16,d.h);
  ctx.fillStyle='#a7a38a';
  for(let y=d.y+10;y+18<d.y+d.h;y+=35)ctx.fillRect(d.x+d.w/2-1,y,2,18);
  // Raised guard rails, joints and cast side faces convey elevation.
  for(const x of [d.x-5,d.x+d.w+1]){
    ctx.fillStyle='#343d38';ctx.fillRect(x,d.y,5,d.h);
    ctx.fillStyle='#c1c4af';ctx.fillRect(x,d.y,2,d.h);
    ctx.fillStyle='#757e72';
    for(let y=d.y+8;y<d.y+d.h;y+=14)ctx.fillRect(x+1,y,4,3);
  }
  ctx.fillStyle='#303b36';ctx.fillRect(d.x-5,d.y+d.h-3,d.w+10,5);
  ctx.restore();
  if(fade){
    ctx.fillStyle='#e1e5c3';ctx.font='bold 10px monospace';ctx.textAlign='center';
    ctx.fillText('UNDERPASS',d.x+d.w/2,d.y+8);
  }
}
