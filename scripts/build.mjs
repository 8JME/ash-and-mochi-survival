import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { CONFIG, HUMAN_ZOMBIE_ASSETS, SURVIVOR_ASSETS } from '../src/config.js';
import { AUDIO_ASSETS } from '../src/audio-assets.js';

/**
 * Dependency-free standalone builder. The explicit module order is intentional:
 * each source module uses named imports and exports, which become shared lexical
 * bindings inside one IIFE. The original ES modules remain the primary source.
 */
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = name => fs.readFile(path.join(root, name), 'utf8');
// The package version owns the artifact name. Fail on a stale browser title
// instead of shipping different version markers in modular and offline builds.
const {version} = JSON.parse(await read('package.json'));
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid package release version: '+version);
const index = await read('index.html');
if(index.match(/class="title-kicker">ASH &amp; MOCHI · v([^<]+)</)?.[1]!==version)
  throw Error('Title version must match package version '+version);
const standaloneName = 'ash-and-mochi-level-1-v'+version+'.html';
const order = ['config','level','elevation','collision','pickups','actors','humans','life-cycle','interiors','story','game-state','input','sprites','roads','world-renderer','interior-renderer','renderer','viewport','ui','audio-assets','audio','main'];
const assets = {};
for (const [key,file] of Object.entries(CONFIG.assets)) assets[key] = 'data:image/png;base64,'+(await fs.readFile(path.join(root,file))).toString('base64');
const humanAssets = {};
for (const [key,file] of Object.entries(HUMAN_ZOMBIE_ASSETS)) {
  const png = await fs.readFile(path.join(root,file));
  if (png.length < 24 || png.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' ||
      png.readUInt32BE(16) !== 256 || png.readUInt32BE(20) !== 256) {
    throw Error('Invalid human zombie atlas: '+file);
  }
  humanAssets[key] = 'data:image/png;base64,'+png.toString('base64');
}
const survivorAssets = {};
for(const [key,spec] of Object.entries(SURVIVOR_ASSETS)){
  const png=await fs.readFile(path.join(root,spec.src));
  if(png.length<24||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
     png.readUInt32BE(16)!==spec.columns*64||png.readUInt32BE(20)!==256)
    throw Error('Invalid survivor atlas: '+spec.src);
  survivorAssets[key]='data:image/png;base64,'+png.toString('base64');
}
const audio={};
const audioMime={'.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.aac':'audio/aac','.flac':'audio/flac'};
for(const [key,asset] of Object.entries(AUDIO_ASSETS)){
  const mime=audioMime[path.extname(asset.src).toLowerCase()];
  if(!mime)throw Error('Unsupported sound file extension: '+asset.src);
  audio[key]='data:'+mime+';base64,'+(await fs.readFile(path.join(root,asset.src))).toString('base64');
}
const source = [];
for (const module of order) {
  const code = (await read('src/'+module+'.js'))
    .replace(/^import .*;\s*$/gm,'')
    .replace(/^export\s+(?=(?:async\s+)?(?:class|function|const|let|var)\b)/gm,'');
  source.push('// ---- '+module+' ----\n'+code);
}
const bundle = '(()=>{\n"use strict";\nglobalThis.EMBEDDED_ASSETS='+JSON.stringify(assets)+';\nglobalThis.EMBEDDED_HUMAN_ZOMBIE_ASSETS='+JSON.stringify(humanAssets)+';\nglobalThis.EMBEDDED_SURVIVOR_ASSETS='+JSON.stringify(survivorAssets)+';\nglobalThis.EMBEDDED_AUDIO='+JSON.stringify(audio)+';\n'+source.join('\n')+'\n})();';
new vm.Script(bundle); // Fail the build on syntax errors.
const html = index
  .replace('<link rel="stylesheet" href="styles.css">','<style>'+await read('styles.css')+'</style>')
  .replace('<script type="module" src="src/main.js"></script>','<script>'+bundle+'</script>');
await fs.mkdir(path.join(root,'dist'),{recursive:true});
await fs.writeFile(path.join(root,'dist',standaloneName),html);
console.log('Standalone build created: dist/'+standaloneName);
