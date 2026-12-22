import { CONFIG } from './config.js';

/** Atlas source files stay unmodified; prepare fixed-size frames in memory. */
export async function loadSprites(assetUrls = CONFIG.assets) {
  const load = url => new Promise((resolve, reject) => {
    const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = url;
  });
  const atlases = {};
  await Promise.all(Object.entries(assetUrls).map(async ([key, url]) => {
    const image = await load(url);
    atlases[key] = Array.from({ length: 4 }, (_, row) => Array.from({ length: 4 }, (_, col) => {
      const x = Math.round(col * image.width / 4);
      const y = Math.round(row * image.height / 4);
      const right = Math.round((col + 1) * image.width / 4);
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
