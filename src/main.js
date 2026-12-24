import { CONFIG } from './config.js';
import { GameState } from './game-state.js';
import { Input } from './input.js';
import { loadSprites, loadHumanZombieSprites, loadSurvivorSprites } from './sprites.js';
import { Renderer } from './renderer.js';
import { GameUI } from './ui.js';
import { GameAudio } from './audio.js';
import { AUDIO_ASSETS } from './audio-assets.js';
import { resizeViewport } from './viewport.js';

/** Entry point: coordinate modules, asset loading, and the browser frame loop. */
async function startGame() {
  const canvas = document.querySelector('#game');
  const status = document.querySelector('#load-status');
  const state = new GameState();
  const ui = new GameUI();
  const audio = new GameAudio(globalThis.EMBEDDED_AUDIO || {});
  const sound = document.querySelector('#sound-toggle');
  const volume = document.querySelector('#sound-volume');
  // Browser autoplay policy: first keyboard/pointer gesture starts the audio graph.
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  sound.addEventListener('click', () => {
    audio.setEnabled(!audio.enabled);
    sound.textContent = audio.enabled ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', String(audio.enabled));
  });
  volume.addEventListener('input', () => audio.setVolume(Number(volume.value)/100));
  for(const group of ['music','effects','voice']){
    const control=document.querySelector('#'+group+'-volume');
    control.addEventListener('input',()=>audio.setGroupVolume(group,Number(control.value)/100));
  }
  const title=document.querySelector('#title-screen');
  const start=document.querySelector('#start-game');
  const titleNote=document.querySelector('#title-audio-note');
  const main=document.querySelector('main');
  let scene='title';
  const reset = () => { if(scene==='gameplay')state.startOpening();else state.reset(); input.clear(); audio.reset(); };
  const input = new Input(() => state.switchCat(), reset, ()=>scene==='gameplay'&&state.status==='playing');
  const expand=document.querySelector('#expand-game');
  let expanded=false;
  expand.addEventListener('click',()=>{
    expanded=!expanded;main.classList.toggle('expanded',expanded);
    expand.textContent=expanded?'Fit screen':'Expand';expand.setAttribute('aria-pressed',String(expanded));
    resizeViewport(canvas,state.level);
  });
  document.querySelector('#continue-run').addEventListener('click',event=>{
    event.preventDefault();
    if(!state.continueAfterLoss())return;
    input.clear();
    // Commit the UI immediately in this event, not on the next animation frame.
    ui.update(state);canvas.focus?.();
  });
  document.querySelector('#touch-switch').addEventListener('click',()=>state.switchCat());
  function setScene(next) {
    scene=next;reset();audio.setScene(next);
    title.hidden=next!=='title';main.classList.toggle('title-active',next==='title');
    resizeViewport(canvas,state.level);
    if(next==='title')titleNote.textContent='Select play title music to hear the soundtrack.';
  }
  start.addEventListener('click',()=>{setScene('gameplay');audio.unlock();});
  document.querySelector('#main-menu').addEventListener('click',()=>setScene('title'));
  document.querySelector('#title-listen').addEventListener('click',async()=>{
    audio.setEnabled(true);sound.textContent='Sound on';sound.setAttribute('aria-pressed','true');
    titleNote.textContent='Loading title music…';
    await audio.unlock();
    titleNote.textContent=audio.ready()&&audio.buffers.titleMusic?'Now playing: '+AUDIO_ASSETS.titleMusic.title:'Title music is unavailable.';
  });
  document.querySelector('#switch').addEventListener('click', () => state.switchCat());
  document.querySelectorAll('[data-restart]').forEach(b => b.addEventListener('click', reset));
  try {
    // The standalone build supplies embedded PNG data; the source uses relative URLs.
    const [cats, humans, survivors] = await Promise.all([
      loadSprites(globalThis.EMBEDDED_ASSETS || CONFIG.assets),
      loadHumanZombieSprites(globalThis.EMBEDDED_HUMAN_ZOMBIE_ASSETS),
      loadSurvivorSprites(globalThis.EMBEDDED_SURVIVOR_ASSETS)
    ]);
    const atlases = {...cats, ...humans, ...survivors};
    const renderer = new Renderer(canvas, state.level, atlases);
    const resize=()=>resizeViewport(canvas,state.level);
    resize();
    if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(resize);observer.observe(document.querySelector('.game-shell'));}
    window.addEventListener('resize',resize);
    let last = 0;
    status.hidden = true;
    start.disabled=false;
    function frame(time) {
      const dt = last ? Math.min((time - last) / 1000, CONFIG.maxDelta) : 0;
      last = time;
      // Freeze all simulation while the title menu is visible.
      if(scene==='gameplay'){state.update(input.read(),dt);audio.update(state);}
      renderer.draw(state);ui.update(state);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  } catch (error) {
    status.textContent = 'Unable to load character assets. Use the standalone build or local server.';
    console.error('Game startup failed', error);
  }
}
startGame();
