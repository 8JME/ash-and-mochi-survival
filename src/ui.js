/** DOM presentation and accessibility. State remains authoritative. */
// Never replace a button text node while a pointer is pressed. This also avoids
// repeatedly announcing identical content to assistive technologies.
function setText(node,value){if(node.textContent!==value)node.textContent=value;}
function setHidden(node,hidden){if(node.hidden!==hidden)node.hidden=hidden;}
export class GameUI {
  constructor(){
    for(const id of ['score','objective','chapter-label','overlay','result','result-detail','continue-run','restart-result','farewell','switch','touch-switch'])
      this[id]=document.querySelector('#'+id);
  }
  update(state){
    setText(this.score,String(state.score));
    for(const cat of state.cats){
      const prefix=cat.name.toLowerCase(),card=document.querySelector('#'+prefix+'-card');
      document.querySelector('#'+prefix+'-health').value=cat.health;
      setText(document.querySelector('#'+prefix+'-hp'),cat.life==='dead'?'Deceased':cat.life==='safe'?'Safe · '+Math.round(cat.health)+' HP':Math.round(cat.health)+' HP');
      document.querySelector('#'+prefix+'-stamina').value=cat.stamina;
      card.classList.toggle('active',state.leader===cat&&cat.life==='active');
      card.classList.toggle('deceased',cat.life==='dead');card.classList.toggle('safe',cat.life==='safe');
    }
    const one=state.controllable.length===1?state.controllable[0].name:null;
    setText(this['chapter-label'],state.opening?'ASH & MOCHI / LEVEL 01 · HOME':'ASH & MOCHI / LEVEL 01');
    setText(this.objective,state.opening?state.opening.objective:state.status==='playing'?(one?'Guide '+one+' to the safe house.':'Reach the safe house with both cats.'):
      state.status==='grief'?'A companion has fallen.':state.status==='farewell'?'A final farewell.':
      state.status==='won'?'Safe house reached.':'The journey has ended.');
    this.switch.disabled=state.controllable.length<2||state.status!=='playing';
    this['touch-switch'].disabled=this.switch.disabled;
    setHidden(this.farewell,state.status!=='farewell');
    if(state.status==='farewell')setText(this.farewell,state.farewell.message);
    const grief=state.status==='grief',terminal=state.status==='won'||state.status==='lost';
    setHidden(this.overlay,!(grief||terminal));
    setHidden(this['continue-run'],!grief);
    setHidden(this['restart-result'],!(grief||terminal));
    if(grief){
      const {deceased,survivor}=state.deathNotice;
      setText(this.result,deceased+' has fallen');
      setText(this['result-detail'],deceased+'\'s spirit will stay with '+survivor+'. Continue the journey to the safe house.');
      setText(this['continue-run'],'Continue as '+survivor);
    }else if(terminal){
      setText(this.result,state.status==='won'?'Safe at last':'Together until the end');
      setText(this['result-detail'],state.status==='won'?
        state.safeCats.map(c=>c.name).join(' and ')+' reached the safe house. Score: '+state.score:
        'Ash and Mochi have said their final farewell. Score: '+state.score);
    }
  }
}
