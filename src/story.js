import { humanZombieVariant } from './config.js';
import { createHomeLevel } from './interiors.js';
import { distance, inRect, clearSight } from './collision.js';

/** The opening is a guided but playable scene. The back wall remains secure;
 * actual combat starts only after the cats cross the front-door portal. */
const ARRIVALS=[
  {at:1.2,x:412,y:12,goalX:414},{at:2.4,x:510,y:8,goalX:469},
  {at:3.3,x:294,y:10,goalX:385},{at:4.5,x:188,y:12,goalX:213},
  {at:6,x:601,y:8,goalX:503},{at:7.5,x:116,y:8,goalX:157},
  {at:9,x:641,y:12,goalX:540},{at:11,x:335,y:8,goalX:325}
];
export class HomeOpening {
  constructor(){
    this.level=createHomeLevel();
    this.elapsed=0;this.stage='quiet';this.spawned=0;this.waiting=false;
  }
  get objective(){
    if(this.stage==='quiet')return 'Home • Explore with Ash and Mochi.';
    if(this.stage==='warning')return 'Something is moving outside the back windows…';
    return this.waiting?'Wait for your companion at the front door.':'Zombies in the backyard! Escape through the front door.';
  }
  update(state,input,dt){
    this.elapsed+=dt;
    if(this.elapsed>=5)this.stage='escape';
    else if(this.elapsed>=1.2)this.stage='warning';
    while(this.spawned<ARRIVALS.length&&this.elapsed>=ARRIVALS[this.spawned].at){
      const a=ARRIVALS[this.spawned++];
      state.zombies.push({openingId:this.spawned,visualVariant:humanZombieVariant(this.spawned-1),x:a.x,y:a.y,goalX:a.goalX,dir:0,phase:0,alerted:false});
    }
    // The visible backyard crowd builds pressure but cannot enter the home.
    for(const z of state.zombies){
      const dx=z.goalX-z.x,dy=105-z.y,gap=Math.hypot(dx,dy);
      if(gap>1){
        const step=Math.min(gap,dt*26);
        z.x+=dx/gap*step;z.y+=dy/gap*step;z.phase+=dt*5;
      }
    }
    state.moveParty(input,dt);
    const leader=state.leader;
    const atDoor=inRect(leader,this.level.exitZone);
    const together=state.controllable.every(cat=>distance(cat,leader)<=70&&clearSight(this.level,cat,leader));
    this.waiting=this.stage==='escape'&&atDoor&&!together;
    return this.stage==='escape'&&atDoor&&together;
  }
}

/** Translate only the crowd that actually appeared in the prologue to safe
 * backyard slots behind the exterior home. Existing street zombies stay intact.
 * Choose the nearest unused slot to preserve the approximate left/right order. */
export function carryBackyardCrowd(opening, crowd, neighborhood){
  const room=opening.level.rooms;
  const home=neighborhood.houses.find(h=>h.name==='Home');
  const available=neighborhood.backyardSpawns.map(p=>({...p}));
  return crowd.map(z=>{
    const projected={
      x:home.x+(z.x-room.x)/room.w*home.w,
      y:home.y-20-(105-z.y)*.65
    };
    available.sort((a,b)=>distance(a,projected)-distance(b,projected));
    const point=available.shift();
    return {...point,openingId:z.openingId,origin:'home-backyard'};
  });
}
