import { CONFIG } from './config.js';
import { makeWorldCanvas } from './world-renderer.js';
import { spriteSelection, zombieSpriteSelection, humanZombieSpriteSelection, survivorSpriteSelections } from './sprites.js';
import { drawBridgeDeck } from './roads.js';
import { makeHomeCanvas,drawHomeExit } from './interior-renderer.js';
import { resizeViewport } from './viewport.js';

/** Canvas rendering only: no gameplay state is mutated by this class. */
export class Renderer {
  constructor(canvas, level, atlases) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.level=level;this.world = makeWorldCanvas(level); this.atlases = atlases;
    this.camera = { x: 0, y: 0 };
  }
  draw(state) {
    if(this.level!==state.level){
      this.level=state.level;
      this.world=state.opening?makeHomeCanvas(state.level):makeWorldCanvas(state.level);
      resizeViewport(this.canvas,state.level);
    }
    const { ctx, canvas } = this;
    const target = state.leader;
    const cam = this.camera;
    cam.x = Math.round(Math.max(0, Math.min(state.level.width - canvas.width, target.x - canvas.width / 2)));
    cam.y = Math.round(Math.max(0, Math.min(state.level.height - canvas.height, target.y - canvas.height / 2)));
    ctx.drawImage(this.world, cam.x, cam.y, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    ctx.save(); ctx.translate(-cam.x, -cam.y);
    if(state.opening)drawHomeExit(ctx,state.opening,state.elapsed);
    for (const item of state.pickups) if (!item.collected) this.pickup(item, state.elapsed);
    const actors = [
      ...state.cats.filter(c=>c.life!=='dead').map(cat => ({ object: cat, isCat: true, selected: cat === state.leader&&cat.life==='active' })),
      ...state.bodies.filter(b=>!b.reanimated).map(body=>({object:body,isBody:true})),
      ...(state.humans||[]).filter(h=>h.state!=='escaped'&&h.state!=='turned').map(h=>({object:h,isHuman:true})),
      ...state.zombies.map(z => ({ object: z, isCat: false }))
    ].sort((a, b) => a.object.y - b.object.y);
    const drawActor=entry=>{
      if(entry.isHuman)this.human(entry.object);
      else if(entry.isBody)this.body(entry.object);
      else if(entry.isCat)this.cat(entry.object,entry.selected);
      else if(entry.object.catName)this.zombieCat(entry.object);
      else this.zombie(entry.object);
    };
    // Ground actors are below the deck; raised actors must be painted above it.
    for(const entry of actors.filter(e=>!e.object.bridgeId))drawActor(entry);
    for(const bridge of state.level.overpasses)drawBridgeDeck(ctx,bridge,state.cats.filter(c=>c.life!=='dead'));
    for(const entry of actors.filter(e=>e.object.bridgeId))drawActor(entry);
    for(const ghost of state.ghosts)if(!ghost.departed)this.ghost(ghost,state);
    ctx.restore();
    if(!state.opening)this.minimap(state);
  }
  cat(cat, selected) {
    const { ctx } = this;
    ctx.fillStyle = '#202d2488'; ctx.beginPath(); ctx.ellipse(cat.x, cat.y, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (selected) { ctx.strokeStyle = '#f4eab1'; ctx.beginPath(); ctx.ellipse(cat.x, cat.y, 15, 7, 0, 0, Math.PI*2); ctx.stroke(); }
    const { atlas, row, column } = spriteSelection(cat);
    const image = this.atlases[atlas][row][column];
    ctx.globalAlpha = cat.hit > 0 ? .7 : 1;
    ctx.drawImage(image, Math.round(cat.x - 32), Math.round(cat.y - 38), 64, 64);
    ctx.globalAlpha = 1;
    ctx.font = '9px monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = '#172018d9'; ctx.fillRect(Math.round(cat.x-(cat.life==='safe'?26:18)),Math.round(cat.y-45),cat.life==='safe'?52:36,12);
    ctx.fillStyle = selected ? '#f8efb8' : '#e0e9d8'; ctx.fillText(cat.life==='safe'?cat.name+' ✓':cat.name, Math.round(cat.x), Math.round(cat.y-36));
  }
  /** Reuse the approved character sprites so each body and spirit is recognizable.
   * Fallen bodies and ghosts still use the living portraits with visual effects. */
  body(body){
    const {ctx}=this;const {atlas,row,column}=spriteSelection({...body,mode:'idle'});
    ctx.save();ctx.translate(body.x,body.y);ctx.rotate(Math.PI/2);
    ctx.globalAlpha=.68;ctx.filter='grayscale(80%)';ctx.drawImage(this.atlases[atlas][row][column],-32,-32,64,64);ctx.restore();
    ctx.fillStyle='#b99b98';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText(body.name+' (fallen)',body.x,body.y-28);
  }
  zombieCat(z){
    const {ctx}=this;const {atlas,row,column}=zombieSpriteSelection(z);
    // Dedicated undead art preserves each cat's original pattern without a generic color filter.
    ctx.drawImage(this.atlases[atlas][row][column],Math.round(z.x-32),Math.round(z.y-38),64,64);
    ctx.strokeStyle='#b46b60';ctx.beginPath();ctx.ellipse(z.x,z.y,14,6,0,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#e8a38c';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText(z.catName+' zombie',z.x,z.y-40);
  }
  ghost(ghost,state){
    const {ctx,canvas}=this;const {atlas,row,column}=spriteSelection({...ghost,mode:'idle'});
    const progress=state.farewell?Math.max(0,(state.farewell.elapsed-1.8)/(state.farewell.duration-1.8)):0;
    const float=Math.sin(state.elapsed*3+ghost.phase)*2-7-progress*(canvas.height+85);
    ctx.save();ctx.globalAlpha=.56*(1-progress*.9);ctx.filter='grayscale(100%) brightness(160%)';
    ctx.shadowColor='#c6e9f1';ctx.shadowBlur=9;
    ctx.drawImage(this.atlases[atlas][row][column],Math.round(ghost.x-32),Math.round(ghost.y-38+float),64,64);
    ctx.filter='none';ctx.shadowBlur=0;ctx.fillStyle='#d5eff4';ctx.font='9px monospace';ctx.textAlign='center';
    ctx.fillText(ghost.name+' • spirit',ghost.x,ghost.y-40+float);ctx.restore();
  }
  /** Survivor art shares the human foot anchor and existing bridge/depth pass. */
  human(h) {
    const {ctx}=this,x=Math.round(h.x),y=Math.round(h.y);
    ctx.fillStyle='#30392e88';ctx.fillRect(x-7,y-3,16,5);
    const image=survivorSpriteSelections(h).map(({atlas,row,column})=>this.atlases?.[atlas]?.[row]?.[column]).find(Boolean);
    if(image){
      if(h.state==='living'&&h.hit>0)ctx.globalAlpha=.7;
      ctx.drawImage(image,x-32,y-56,64,64);ctx.globalAlpha=1;return;
    }
    // Optional art failure: an identifiable neutral marker, never a hostile-looking sprite.
    ctx.fillStyle='#273632';ctx.fillRect(x-9,y-25,18,22);
    ctx.fillStyle='#d6d9c6';ctx.fillRect(x-7,y-23,14,18);
    ctx.fillStyle='#e8e9da';ctx.font='9px monospace';ctx.textAlign='center';
    ctx.fillText(h.label+' • '+h.state,x,y-29);
  }
  /** Cosmetic human sprite; keep the original silhouette as a visible fallback. */
  zombie(z) {
    const { ctx } = this, x = Math.round(z.x), y = Math.round(z.y);
    const step = Math.floor(z.phase) % 2 ? 2 : -2;
    const box = (a,b,w,h,c) => {ctx.fillStyle=c;ctx.fillRect(x+a,y+b,w,h);};
    box(-7,-3,16,5,'#30392e88');
    const {atlas,row,column} = humanZombieSpriteSelection(z);
    const image = this.atlases?.[atlas]?.[row]?.[column];
    if (image) {
      // Normalized cells place the feet near row 56; world y remains the ground anchor.
      ctx.drawImage(image,x-32,y-56,64,64);
      if (z.alerted) { box(-1,-53,3,5,'#dc966b'); box(-1,-46,3,2,'#dc966b'); }
      return;
    }
    box(-6,-12,5,11+step,'#3e4140'); box(1,-12,5,11-step,'#343b38');
    box(-8,-24,16,14,'#77816a'); box(-5,-22,11,10,'#65715a');
    box(-12,-22,5,11+step,'#a3ae85'); box(7,-22,5,11-step,'#949d76');
    box(-6,-32,12,11,'#adb797'); box(-7,-33,14,4,'#485343');
    if (z.dir !== 3) { box(-4,-27,2,2,'#252c26'); box(2,-27,2,2,'#252c26'); }
    if (z.alerted) { box(-1,-40,3,5,'#dc966b'); box(-1,-33,3,2,'#dc966b'); }
  }
  pickup(item, elapsed) {
    const { ctx } = this, x=Math.round(item.x), y=Math.round(item.y + Math.sin(elapsed * 3)*2);
    ctx.fillStyle='#28352999';ctx.fillRect(x-7,y-4,14,11);
    if (item.kind === 'health') {
      ctx.fillStyle='#d8e1c2';ctx.fillRect(x-6,y-7,12,12);
      ctx.fillStyle='#a6544b';ctx.fillRect(x-1,y-5,3,8);ctx.fillRect(x-3,y-3,7,3);
    } else if(item.kind==='treat') {
      // Tiny fish-shaped treat: gold rather than green score tokens.
      ctx.fillStyle='#d5b476';ctx.fillRect(x-5,y-3,9,6);ctx.fillRect(x+4,y-5,3,10);
      ctx.fillStyle='#725b3e';ctx.fillRect(x-4,y-1,2,2);
    } else {
      ctx.fillStyle='#a7bc75';ctx.fillRect(x-5,y-6,10,10);ctx.fillStyle='#d7e9a6';ctx.fillRect(x-3,y-4,6,6);
    }
  }
  minimap(state) {
    const {ctx,canvas}=this, w=128,h=71,x=canvas.width-w-8,y=8, sx=w/state.level.width,sy=h/state.level.height;
    ctx.fillStyle='#172219e6';ctx.fillRect(x,y,w,h);
    ctx.fillStyle='#586059';for(const r of state.level.roads)ctx.fillRect(x+r.x*sx,y+r.y*sy,r.w*sx,r.h*sy);
    ctx.fillStyle='#a4aa96';for(const b of state.level.overpasses){const r=b.deck;ctx.fillRect(x+r.x*sx,y+r.y*sy,r.w*sx,r.h*sy)}
    ctx.fillStyle='#9fa28e';for(const o of state.level.houses)ctx.fillRect(x+o.x*sx,y+o.y*sy,o.w*sx,o.h*sy);
    ctx.fillStyle='#887c68';for(const b of state.level.boundaries||[])ctx.fillRect(x+b.x*sx,y+b.y*sy,Math.max(1,b.w*sx),Math.max(1,b.h*sy));
    ctx.fillStyle='#c0ed95';const z=state.level.safeZone;ctx.fillRect(x+z.x*sx,y+z.y*sy,z.w*sx,z.h*sy);
    for(const item of state.pickups.filter(p=>p.kind==='health'&&!p.collected)){ctx.fillStyle='#e5a6a0';ctx.fillRect(x+item.x*sx-1,y+item.y*sy-1,3,3);}
    for(const c of state.cats.filter(c=>c.life!=='dead')){ctx.fillStyle=c.life==='safe'?'#a3d98c':c===state.leader?'#f6d88e':'#dbe5ef';ctx.fillRect(x+c.x*sx-1,y+c.y*sy-1,3,3)}
    ctx.strokeStyle='#b7bba171';ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  }
}
