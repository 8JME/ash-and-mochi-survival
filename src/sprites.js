import { CONFIG, HUMAN_ZOMBIE_ASSETS, SURVIVOR_ASSETS } from './config.js';

/** Atlas source files stay unmodified; prepare fixed-size frames in memory. */
export async function loadSprites(assetUrls = CONFIG.assets, {exactSize = false, columns = 4} = {}) {
  const load = url => new Promise((resolve, reject) => {
    const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = url;
  });
  const atlases = {};
  await Promise.all(Object.entries(assetUrls).map(async ([key, url]) => {
    const image = await load(url);
    if (exactSize && (image.width !== columns*64 || image.height !== 256)) throw new Error("Invalid human atlas dimensions: "+key);
    atlases[key] = Array.from({ length: 4 }, (_, row) => Array.from({ length: columns }, (_, col) => {
      const x = Math.round(col * image.width / columns);
      const y = Math.round(row * image.height / 4);
      const right = Math.round((col + 1) * image.width / columns);
      const bottom = Math.round((row + 1) * image.height / 4);
      const frame = document.createElement('canvas'); frame.width = frame.height = 64;
      const draw = frame.getContext('2d'); draw.imageSmoothingEnabled = false;
      draw.drawImage(image, x, y, right - x, bottom - y, 0, 0, 64, 64);
      return frame;
    }));
  }));
  return atlases;
}
/** Idle occupies column zero; sprint occupies columns one through three. */
export function spriteSelection(cat) {
  const prefix = cat.name.toLowerCase();
  const walk = cat.mode === 'walk';
  return {
    atlas: prefix + (walk ? 'Walk' : 'Sprint'),
    row: cat.dir,
    column: cat.mode === 'idle' ? 0 : walk ? Math.floor(cat.phase) % 4 : 1 + Math.floor(cat.phase) % 3
  };
}

/** Undead cats use their own four-direction, four-frame animation atlases. */
export function zombieSpriteSelection(zombie) {
  return {atlas:zombie.catName.toLowerCase()+'Zombie',row:zombie.facing??zombie.dir,column:Math.floor(zombie.phase)%4};
}

/** A corrupt or unavailable human atlas must not prevent play or hide an enemy. */
export async function loadHumanZombieSprites(assetUrls = HUMAN_ZOMBIE_ASSETS) {
  const entries = await Promise.all(Object.keys(HUMAN_ZOMBIE_ASSETS).map(async key => {
    try {
      if (!assetUrls[key]) return [];
      const frames = await loadSprites({[key]: assetUrls[key]}, {exactSize:true});
      return [[key, frames[key]]];
    } catch {
      return [];
    }
  }));
  return Object.fromEntries(entries.flat());
}

export function humanZombieSpriteSelection(zombie) {
  return {atlas:zombie.visualVariant,row:zombie.facing??zombie.dir,column:Math.floor(zombie.phase)%4};
}

/** Every optional survivor sheet has its own shape and failure boundary. */
export async function loadSurvivorSprites(assetUrls = Object.fromEntries(
  Object.entries(SURVIVOR_ASSETS).map(([key,spec])=>[key,spec.src])
)) {
  const entries=await Promise.all(Object.entries(SURVIVOR_ASSETS).map(async ([key,spec])=>{
    try{
      if(!assetUrls[key])return [];
      const atlas=await loadSprites({[key]:assetUrls[key]},{exactSize:true,columns:spec.columns});
      return [[key,atlas[key]]];
    }catch{return [];}
  }));
  return Object.fromEntries(entries.flat());
}

/** Ordered, identity-preserving candidates. Never display an undead frame as living. */
export function survivorSpriteSelections(h) {
  const row=h.facing??h.dir,phase=Math.floor(h.phase),id=h.id;
  if(h.state==='injured'||h.state==='turning')return [{atlas:id+'Transition',row,column:h.state==='injured'?0:1}];
  if(h.state!=='living')return [];
  const walk={atlas:id+'Walk',row,column:h.mode==='idle'?0:phase%4};
  const sprint={atlas:id+'Sprint',row,column:h.mode==='flee'?1+phase%3:0};
  return h.mode==='walk'?[walk,sprint]:[sprint,walk];
}
