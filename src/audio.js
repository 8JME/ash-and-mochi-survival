import { AUDIO_ASSETS } from './audio-assets.js';

// Legacy fixtures/actors without target metadata retain their prior cat-only alert behavior.
const catDangerAlert = z => z.alertedCat ?? z.alerted;

/**
 * Audio observes gameplay without owning it. Browser playback can fail or be
 * muted without affecting movement, state transitions, or collision.
 */
export function audioSnapshot(state) {
  return {
    active:state.active,status:state.status,elapsed:state.elapsed,
    openingStage:state.opening?.stage,score:state.score,health:state.cats.map(c=>c.health),
    items:state.pickups.map(p=>p.collected),alerts:state.zombies.map(catDangerAlert)
  };
}

export function audioEvents(previous,state) {
  if(!previous||state.elapsed<previous.elapsed)return [];
  const events=[];
  if(state.active!==previous.active)events.push('switch');
  if(state.score>previous.score)events.push('pickup');
  if(state.cats.some((c,i)=>c.health<previous.health[i]))events.push('hurt');
  if(state.pickups.some((p,i)=>p.kind==='health'&&p.collected&&!previous.items[i]))events.push('heal');
  if(state.opening?.stage==='warning'&&previous.openingStage!=='warning')events.push('homeWarning');
  if(state.zombies.some((z,i)=>catDangerAlert(z)&&!previous.alerts[i]))events.push('alert');
  if(state.status!==previous.status&&state.status!=='playing')events.push(state.status);
  // The actual collector may be the companion, not the currently controlled cat.
  for(const [i,item] of state.pickups.entries()){
    if(item.collected&&!previous.items[i]&&item.collectedBy){
      const key=item.collectedBy.toLowerCase()+(item.kind==='treat'?'Treat':'Powerup');
      if(AUDIO_ASSETS[key])events.push(key);
    }
  }
  return events;
}

/** File-backed Web Audio mixer with independent music, effects and voice buses. */
export class GameAudio {
  constructor(embedded={}) {
    this.enabled=true;this.volume=.55;this.levels={music:.65,effects:.75,voice:.85};
    this.context=null;this.master=null;this.buses={};this.buffers={};this.loading=null;this.loaded=false;
    this.sources={};this.embedded=embedded;this.scene='title';
    this.previous=null;this.nextStep=0;this.lastAlert=-Infinity;
  }
  async unlock() {
    if(!this.enabled)return;
    try{
      if(!this.context){
        const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
        if(!Audio)return;
        this.context=new Audio();this.master=this.context.createGain();
        this.master.gain.value=this.volume;this.master.connect(this.context.destination);
        for(const [group,value] of Object.entries(this.levels)){
          const gain=this.context.createGain();gain.gain.value=value;gain.connect(this.master);this.buses[group]=gain;
        }
      }
      // Resume inside the activation gesture, before awaiting asset loads.
      if(this.context.state==='suspended')await this.context.resume();
      if(!this.loading)this.loading=this.loadAssets();
      await this.loading;
    }catch(error){console.warn('Audio unavailable:',error);}
  }
  /** A missing/unsupported individual clip is skipped rather than crashing the game. */
  async loadAssets() {
    await Promise.all(Object.entries(AUDIO_ASSETS).map(async ([key,asset])=>{
      try{
        const response=await fetch(this.embedded[key]||asset.src);
        if(!response.ok)throw Error('HTTP '+response.status);
        this.buffers[key]=await this.context.decodeAudioData(await response.arrayBuffer());
      }catch(error){console.warn('Skipped audio clip '+key+':',error);}
    }));
    this.loaded=true;
    this.syncSceneLoops();
  }
  /** Transition music independently from the gameplay state. Only loops matching
   * the current screen are audible; old loops are faded and disconnected. */
  setScene(scene) {
    if(scene!=='title'&&scene!=='gameplay')return;
    this.scene=scene;
    if(this.loaded)this.syncSceneLoops();
  }
  syncSceneLoops() {
    for(const [key,asset] of Object.entries(AUDIO_ASSETS)){
      if(!asset.loop)continue;
      if(asset.scene===this.scene)this.startClip(key,true);
      else if(this.sources[key])this.fadeOutLoop(key);
    }
  }
  fadeOutLoop(key) {
    const entry=this.sources[key];
    if(!entry)return;
    delete this.sources[key]; // A rapid screen change may start a new instance.
    const now=this.context.currentTime;
    entry.gain.gain.setTargetAtTime(0,now,.105);
    entry.source.stop(now+.45);
  }
  setEnabled(value) {
    this.enabled=Boolean(value);
    if(this.master)this.master.gain.setTargetAtTime(this.enabled?this.volume:0,this.context.currentTime,.025);
    if(this.enabled)this.unlock();
  }
  setVolume(value) {
    this.volume=Math.max(0,Math.min(1,value));
    if(this.master&&this.enabled)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.025);
  }
  setGroupVolume(group,value) {
    if(!(group in this.levels))return;
    this.levels[group]=Math.max(0,Math.min(1,value));
    if(this.buses[group])this.buses[group].gain.setTargetAtTime(this.levels[group],this.context.currentTime,.025);
  }
  reset(){this.previous=null;this.nextStep=0;this.lastAlert=-Infinity;}
  ready(){return this.enabled&&this.loaded&&this.context?.state==='running';}
  /** Start a decoded clip routed to the category bus. Loops have a single
   * instance and continue silently through muting, preventing restart pops. */
  startClip(key,loop=false) {
    const item=AUDIO_ASSETS[key],buffer=this.buffers[key];
    if(!item||!buffer||!this.context||!this.buses[item.group]||(loop&&this.sources[key]))return;
    const source=this.context.createBufferSource(),gain=this.context.createGain();
    source.buffer=buffer;source.loop=loop;gain.gain.value=loop?0:item.gain;
    source.connect(gain).connect(this.buses[item.group]);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    if(loop){
      this.sources[key]={source,gain};
      gain.gain.setTargetAtTime(item.gain,this.context.currentTime,.105);
    }
    source.start();
  }
  play(event){if(this.ready())this.startClip(event);}
  update(state){
    const events=audioEvents(this.previous,state);
    this.previous=audioSnapshot(state);
    if(!this.ready())return;
    const clock=state.elapsed;
    for(const event of events){
      if(event==='alert'){
        if(clock-this.lastAlert<2)continue;
        this.lastAlert=clock;
      }
      this.play(event);
    }
    if(state.status==='playing'&&state.leader.mode!=='idle'&&clock>=this.nextStep){
      const sprint=state.leader.mode==='sprint';
      this.play(sprint?'sprint':'step');this.nextStep=clock+(sprint?.13:.22);
    }
  }
}
