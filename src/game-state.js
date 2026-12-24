import { createLevel } from './level.js';
import { HomeOpening, carryBackyardCrowd } from './story.js';
import { updatePickups } from './pickups.js';
import { createCats, createZombies, updatePlayer, updateCompanion, updateZombie } from './actors.js';
import { createHumans, updateHuman, damageHuman, humanIsTransforming, advanceHumanTransformations } from './humans.js';
import { distance, inRect } from './collision.js';
import { createDeathEntities, advanceBodies, followGhost, farewellText, FAREWELL_DURATION } from './life-cycle.js';

/** The simulation owns all survival and story state; the renderer never changes it. */
export class GameState {
  constructor(random=Math.random,{humansEnabled=true}={}){this.random=random;this.humansEnabled=humansEnabled;this.reset();}
  reset(){
    this.opening=null;
    this.level=createLevel();
    this.cats=createCats(this.level);
    this.zombies=createZombies(this.level);
    this.humans=this.humansEnabled?createHumans(this.level):[];
    this.pickups=this.level.pickups.map(p=>({...p,collected:false}));
    this.bodies=[];this.ghosts=[];this.active=0;this.score=0;this.status='playing';
    this.elapsed=0;this.trail=[];this.deathNotice=null;this.farewell=null;
  }
  /** Start the playable prologue without replacing the persistent cat objects. */
  startOpening(){
    this.reset();this.opening=new HomeOpening();this.level=this.opening.level;
    this.cats.forEach((cat,i)=>Object.assign(cat,this.level.spawn[i]));
    this.zombies=[];this.humans=[];this.pickups=[];
  }
  /** Enter the original Level 1 at its original front-door spawn positions. */
  enterNeighborhood(){
    if(!this.opening)return;
    const opening=this.opening,crowd=this.zombies;
    this.opening=null;this.level=createLevel();
    this.level.zombies.push(...carryBackyardCrowd(opening,crowd,this.level));
    this.cats.forEach((cat,i)=>Object.assign(cat,this.level.spawn[i],{bridgeId:null,mode:'idle',dir:2}));
    this.zombies=createZombies(this.level);
    this.humans=this.humansEnabled?createHumans(this.level):[];
    this.pickups=this.level.pickups.map(p=>({...p,collected:false}));
    this.trail=[];
  }
  /** Shared player and companion movement across interior and exterior scenes. */
  moveParty(input,dt){
    const leader=this.leader;
    const contacts=this.humans.filter(h=>h.state==='living'&&h.health>0);
    updatePlayer(this.level,leader,input,dt,contacts);
    if(!this.trail.length||distance(leader,this.trail.at(-1))>=16){
      this.trail.push({x:leader.x,y:leader.y,bridgeId:leader.bridgeId});if(this.trail.length>40)this.trail.shift();
    }
    for(const cat of this.controllable)if(cat!==leader)updateCompanion(this.level,cat,leader,this.trail,dt,contacts);
  }
  get controllable(){return this.cats.filter(c=>c.life==='active'&&c.health>0);}
  get safeCats(){return this.cats.filter(c=>c.life==='safe');}
  get deadCats(){return this.cats.filter(c=>c.life==='dead');}
  get leader(){return this.cats[this.active]||this.cats[0];}
  /** Future levels can initialize from the exact surviving cast; no dead cat is revived. */
  get campaignResult(){
    if(this.status!=='won'&&this.status!=='lost')return null;
    return {level:1,outcome:this.status,survivors:this.safeCats.map(c=>({name:c.name,health:c.health,stamina:c.stamina})),
      deceased:this.deadCats.map(c=>c.name),score:this.score};
  }
  selectSurvivor(){
    const next=this.controllable[0];
    if(next&&!this.controllable.includes(this.leader)){this.active=this.cats.indexOf(next);this.trail=[];}
  }
  switchCat(){
    if(this.status!=='playing'||this.controllable.length<2)return false;
    this.active=1-this.active;this.trail=[];return true;
  }
  continueAfterLoss(){
    if(this.status!=='grief'||!this.controllable.length)return false;
    this.status='playing';this.deathNotice=null;this.selectSurvivor();
    // Give the survivor time to regain control before adjacent zombies can strike.
    this.leader.resumeGrace=1.5;
    return true;
  }
  /** Determine arrivals before attacks so a cat entering safety is protected. */
  markArrivals(){
    for(const cat of this.controllable)if(inRect(cat,this.level.safeZone)){
      cat.life='safe';cat.mode='idle';cat.hit=0;
    }
    this.selectSurvivor();
  }
  /** Detect deaths exactly once and create both the inert body and free spirit. */
  markDeaths(){
    const newlyDead=this.cats.filter(c=>c.life==='active'&&c.health<=0);
    for(const cat of newlyDead){
      const {body,ghost}=createDeathEntities(cat);
      this.bodies.push(body);this.ghosts.push(ghost);
    }
    if(!newlyDead.length)return;
    this.selectSurvivor();
    if(this.controllable.length){
      this.deathNotice={deceased:newlyDead[0].name,survivor:this.controllable[0].name};
      this.status='grief';
    }else{
      // Camera anchors on the surviving safe cat or the last cat to die.
      this.active=this.cats.indexOf(this.safeCats[0]||newlyDead.at(-1));
      this.resolveOutcome();
    }
  }
  resolveOutcome(){
    if(this.controllable.length)return;
    if(this.deadCats.length){
      if(this.farewell)return;
      this.status='farewell';
      const anchor=this.safeCats[0]||this.leader;
      this.active=this.cats.indexOf(anchor);
      // Bring the intangible spirits together for their final scene.
      for(const [i,g] of this.ghosts.entries()){
        g.x=anchor.x+(i===0?-35:35);g.y=anchor.y-20;g.dir=0;
      }
      this.farewell={elapsed:0,duration:FAREWELL_DURATION,
        message:farewellText(this.cats),outcome:this.safeCats.length?'won':'lost'};
    }else this.status='won';
  }
  update(input,dt){
    // A grief prompt pauses the entire game clock, including body reanimation.
    // The timer starts on the first gameplay frame after Continue is accepted.
    if(this.status==='won'||this.status==='lost'||this.status==='grief')return;
    dt=Math.max(0,Math.min(dt,.05));this.elapsed+=dt;
    if(this.opening){
      if(this.opening.update(this,input,dt))this.enterNeighborhood();
      return;
    }
    advanceBodies(this.bodies,this.zombies,dt);
    if(this.status==='farewell'){
      // The physical zombie cats can reanimate/patrol during the departing scene.
      for(const zombie of this.zombies)if(zombie.catName)updateZombie(this.level,zombie,[],dt);
      this.farewell.elapsed+=dt;
      if(this.farewell.elapsed+1e-8>=this.farewell.duration){
        this.ghosts.forEach(g=>g.departed=true);this.status=this.farewell.outcome;
      }
      return;
    }
    this.markDeaths();
    if(this.status!=='playing')return;
    this.markArrivals();this.resolveOutcome();
    if(this.status!=='playing')return;
    for(const cat of this.controllable){
      cat.hit=Math.max(0,(cat.hit||0)-dt);
      cat.resumeGrace=Math.max(0,(cat.resumeGrace||0)-dt);
    }
    this.moveParty(input,dt);
    this.markArrivals();this.resolveOutcome();
    if(this.status!=='playing')return;
    // Capture prior transformations before living actors move or receive damage.
    const transforming=this.humans.filter(humanIsTransforming);
    const activeCats=this.controllable;
    for(const human of this.humans)updateHuman(this.level,human,this.zombies,dt,activeCats);
    const encounter={humans:this.humans,damageHuman};
    for(const zombie of this.zombies)updateZombie(this.level,zombie,this.controllable,dt,encounter);
    advanceHumanTransformations(transforming,this.zombies,dt);
    this.markDeaths();
    if(this.status!=='playing')return;
    updatePickups(this,this.random);
    for(const ghost of this.ghosts)followGhost(ghost,this.leader,dt);
  }
}
