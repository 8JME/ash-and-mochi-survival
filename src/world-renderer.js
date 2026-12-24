import { drawGroundRoads, drawBridgeBase } from './roads.js';

/**
 * Render the environment into a cached canvas. This deliberately procedural
 * placeholder art can be replaced by a tileset later without modifying geometry.
 */
export function makeWorldCanvas(level) {
  const canvas = document.createElement('canvas');
  canvas.width = level.width; canvas.height = level.height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const box = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  // Seeded variation keeps the same surroundings on each restart.
  let seed = 481;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const integer = n => Math.floor(random() * n);
  box(0, 0, level.width, level.height, '#56634a');
  for (let i = 0; i < 13000; i++) {
    box(integer(level.width), integer(level.height), 1 + integer(4), 1, random() > .5 ? '#606c50' : '#4b5945');
  }
  // Junctions are composited as connected roads rather than stacked strips.
  drawGroundRoads(ctx,level.roads);
  for (let i = 0; i < 1000; i++) {
    const x = integer(level.width), y = integer(level.height);
    if (level.roads.some(r => x > r.x + 14 && x < r.x + r.w - 14 && y > r.y + 14 && y < r.y + r.h - 14))
      box(x, y, 2 + integer(4), 1, '#4e5450');
  }
  function house(h, safe = false) {
    // Driveways and shadow are visual only; rectangles above define collision.
    box(h.x + h.w / 2 - 18, h.y + h.h, 36, 43, '#8c8c79');
    box(h.x + 6, h.y + 7, h.w + 5, h.h + 4, '#3e493e');
    box(h.x, h.y, h.w, h.h, '#b8ad94');
    box(h.x - 3, h.y - 3, h.w + 6, h.h - 17, h.color);
    for (let row = 0; row < h.h - 19; row += 8)
      for (let col = 0; col < h.w - 4; col += 12) box(h.x + col + (row % 16 ? 4 : 0), h.y + row, 8, 1, '#303d3b55');
    box(h.x + h.w / 2 - 2, h.y, 4, h.h - 20, '#394640');
    box(h.x - 3, h.y + h.h - 21, h.w + 6, 4, '#777967');
    const doorWidth=h.w<90?34:20;
    box(h.x + h.w / 2 - doorWidth/2, h.y + h.h - 16, doorWidth, 16, safe ? '#7db57c' : '#524b3d');
    for (const offset of (h.w<90?[]:[20,h.w-43])) {
      box(h.x + offset, h.y + h.h - 15, 22, 12, '#3e4f50');
      box(h.x + offset + 10, h.y + h.h - 15, 2, 12, '#b6b6a0');
      box(h.x + offset, h.y + h.h - 10, 22, 2, '#b6b6a0');
    }
    if (h.name) {
      ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#e5ebd6';
      ctx.fillText(h.name.toUpperCase(), h.x + h.w / 2, h.y + 15);
    }
  }
  level.houses.forEach(h => house(h)); house(level.safeHouse, true);
  for (const v of level.vehicles) {
    box(v.x + 3, v.y + 3, v.w, v.h, '#2e3833');
    box(v.x, v.y, v.w, v.h, v.color);
    const horizontal = v.w > v.h;
    if (horizontal) {
      box(v.x + 10, v.y + 4, 13, v.h - 8, '#303f46');
      box(v.x + v.w - 24, v.y + 4, 13, v.h - 8, '#303f46');
      box(v.x + 2, v.y + 2, 4, 7, '#d9d3a5');
      box(v.x + v.w - 6, v.y + v.h - 9, 4, 7, '#a7604f');
    } else {
      box(v.x + 4, v.y + 10, v.w - 8, 13, '#303f46');
      box(v.x + 4, v.y + v.h - 24, v.w - 8, 13, '#303f46');
    }
  }
  for (const b of level.barriers) {
    box(b.x, b.y, b.w, b.h, '#a09772');
    for (let i = 2; i < Math.max(b.w, b.h); i += 11) {
      if (b.w > b.h) box(b.x + i, b.y + 2, 5, b.h - 4, '#6d493b');
      else box(b.x + 2, b.y + i, b.w - 4, 5, '#6d493b');
    }
  }
  // Low perimeter walls share exactly the solid collision footprint.
  // Hard-edged courses, posts and caps match the existing muted pixel palette.
  for(const b of level.boundaries||[]){
    const horizontal=b.w>b.h,long=horizontal?b.w:b.h,wide=horizontal?b.h:b.w;
    const segment=(along,cross,length,depth,color)=>{
      if(horizontal)box(b.x+along,b.y+cross,length,depth,color);
      else box(b.x+cross,b.y+along,depth,length,color);
    };
    box(b.x+3,b.y+4,b.w,b.h,'#384139');
    if(b.kind==='brick'){
      box(b.x,b.y,b.w,b.h,'#79574c');
      for(let cross=3;cross<wide-2;cross+=6){
        segment(0,cross,long,1,'#ad8c71');
        for(let along=6+(cross%12?6:0);along<long;along+=13)
          segment(along,cross+1,1,Math.min(5,wide-cross-1),'#a18a72');
      }
      segment(0,0,long,3,'#b29a82');
      segment(0,wide-3,long,3,'#5b4940');
      if(b.barbed){
        // Wire tops this standalone street barrier only, not the lot walls.
        const mid=Math.floor(wide/2);
        for(const cross of [mid-2,mid+2]){
          segment(0,cross,long,2,'#383e3a');
          segment(0,cross,long,1,'#c5c4ae');
        }
        for(let along=4;along<long-3;along+=9){
          segment(along,mid-5,1,10,'#383e3a');
          segment(along-1,mid-5,3,1,'#d2cbb8');
          segment(along,mid+4,3,1,'#d2cbb8');
        }
      }
    }else if(b.kind==='fence'){
      box(b.x,b.y,b.w,b.h,'#756d55');
      for(let along=0;along<long;along+=6)
        segment(along,0,1,wide,'#514f40');
      segment(0,2,long,2,'#a19676');
      segment(0,wide-4,long,2,'#534d3d');
      for(let along=0;along<long;along+=24){
        const length=Math.min(4,long-along);
        segment(along,0,length,wide,'#a69b7c');
      }
    }else{
      box(b.x,b.y,b.w,b.h,'#a59d84');
      segment(0,0,long,3,'#c0b79a');
      segment(0,wide-4,long,4,'#6e6554');
      for(let along=4;along<long-2;along+=13)
        segment(along,3,Math.min(6,long-along),wide-7,'#795b46');
    }
  }
  // Isolated trees and debris preserve readable pathways.
  const decorations = [[45,165],[295,146],[472,90],[694,135],[970,135],[1160,90],
    [1400,95],[1695,310],[195,550],[465,550],[720,550],[1100,550],[1598,530],
    [42,890],[390,910],[818,902],[1100,910],[1550,920],[280,399],[960,733]];
  for (const [x,y] of decorations) {
    if((level.boundaries||[]).some(b=>x+13>b.x&&x-13<b.x+b.w&&y+7>b.y&&y-19<b.y+b.h)||
       level.houses.some(b=>b.perimeter&&x+13>b.x&&x-13<b.x+b.w&&y+7>b.y&&y-19<b.y+b.h))continue;
    box(x-3,y,6,13,'#554b3a'); box(x-13,y-14,26,19,'#3c5140');
    box(x-9,y-19,18,12,'#465c43'); box(x-14,y-7,8,8,'#566c4c');
    box(x+7,y-12,6,6,'#586d4f');
  }
  for(const bridge of level.overpasses)drawBridgeBase(ctx,bridge);
  // Safe-house entrance is intentionally visible.
  const s = level.safeZone;
  ctx.fillStyle = '#8fbf723a'; ctx.fillRect(s.x,s.y,s.w,s.h);
  ctx.strokeStyle = '#a8d28a'; ctx.setLineDash([5,4]); ctx.strokeRect(s.x+.5,s.y+.5,s.w-1,s.h-1); ctx.setLineDash([]);
  ctx.fillStyle = '#d9edbb'; ctx.font = '9px monospace'; ctx.textAlign = 'center';
  ctx.fillText('SAFE ZONE',s.x+s.w/2,s.y+s.h-8);
  return canvas;
}
