import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { CONFIG } from '../src/config.js';
import { AUDIO_ASSETS } from '../src/audio-assets.js';

/**
 * Dependency-free standalone builder. The explicit module order is intentional:
 * each source module uses named imports and exports, which become shared lexical
 * bindings inside one IIFE. The original ES modules remain the primary source.
 */
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = name => fs.readFile(path.join(root, name), 'utf8');
const order = ['config','level','elevation','collision','pickups','actors','life-cycle','interiors','story','game-state','input','sprites','roads','world-renderer','interior-renderer','renderer','viewport','ui','audio-assets','audio','main'];
const assets = {};
for (const [key,file] of Object.entries(CONFIG.assets)) assets[key] = 'data:image/png;base64,'+(await fs.readFile(path.join(root,file))).toString('base64');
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
const bundle = '(()=>{\n"use strict";\nglobalThis.EMBEDDED_ASSETS='+JSON.stringify(assets)+';\nglobalThis.EMBEDDED_AUDIO='+JSON.stringify(audio)+';\n'+source.join('\n')+'\n})();';
new vm.Script(bundle); // Fail the build on syntax errors.
const html = (await read('index.html'))
  .replace('<link rel="stylesheet" href="styles.css">','<style>'+await read('styles.css')+'</style>')
  .replace('<script type="module" src="src/main.js"></script>','<script>'+bundle+'</script>');
await fs.mkdir(path.join(root,'dist'),{recursive:true});
await fs.writeFile(path.join(root,'dist','ash-and-mochi-level-1-v0.9.1.html'),html);
console.log('Standalone build created: dist/ash-and-mochi-level-1-v0.9.1.html');
