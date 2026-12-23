/**
 * Generate original, deterministic placeholder WAV assets without dependencies.
 * Existing files are intentionally preserved unless --force is supplied.
 * This lets recorded cat voices and a custom soundtrack survive future builds.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir=path.join(root,'assets','audio');
await fs.mkdir(dir,{recursive:true});
const rate=24000, TAU=2*Math.PI, force=process.argv.includes('--force');
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const hz=n=>440*2**((n-69)/12);
const env=(t,d,a=.025,r=.08)=>Math.min(1,t/a,(d-t)/r);
function random(seed=812){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2147483648-1;};}
/** PCM signed 16-bit WAV, with bounded peaks and short fades where appropriate. */
async function writeWav(name,duration,channels,sample){
  const dest=path.join(dir,name);
  if(!force){try{await fs.access(dest);console.log('Preserved',name);return;}catch{}}
  const frames=Math.round(duration*rate), bytes=frames*channels*2;
  const b=Buffer.alloc(44+bytes);
  b.write('RIFF',0);b.writeUInt32LE(36+bytes,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(rate,24);
  b.writeUInt32LE(rate*channels*2,28);b.writeUInt16LE(channels*2,32);b.writeUInt16LE(16,34);
  b.write('data',36);b.writeUInt32LE(bytes,40);
  let peak=0;
  for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){
    const x=clamp(sample(i/rate,c),-.96,.96);peak=Math.max(peak,Math.abs(x));
    b.writeInt16LE(Math.round(x*32767),44+(i*channels+c)*2);
  }
  await fs.writeFile(dest,b);console.log(name,duration+'s',channels+'ch','peak',peak.toFixed(3));
}
/** Original ambient electronic score. A repeating 48s phrase uses dark voiced
 * chords, gently pulsing bass and sparse bell accents. Each layer fades at its
 * phrase edges so the exported loop can wrap without an abrupt click. */
const chords=[[38,50,53,57,64],[34,46,53,57,60],[41,53,56,60,65],[36,48,51,55,62],
  [38,50,53,57,64],[34,46,53,57,60],[31,43,50,58,62],[36,48,51,55,62]];
const phrase=6, trackLength=48;
function pad(t,ch){
  let total=0;
  // Crossfade each chord with its neighbors over 1.5s, including the loop seam.
  for(let index=0;index<chords.length;index++){
    const delta=((t-index*phrase+trackLength+1.5)%trackLength)-1.5;
    if(delta< -1.5||delta>=phrase+1.5)continue;
    const fade=Math.min(1,(delta+1.5)/1.5,(phrase+1.5-delta)/1.5);
    const gain=fade*fade*(3-2*fade);
    for(let j=1;j<chords[index].length;j++){
      const f=hz(chords[index][j]),periodic=Math.round(f*trackLength)/trackLength;
      const phase=TAU*periodic*t+j*.6;
      total+=gain*(.55*Math.sin(phase)+.28*Math.sin(phase*2+.65*Math.sin(TAU*t/12+j))+
        .13*Math.sin(phase*3+(ch?1:-1)*.6))*.029;
    }
  }
  return total;
}
function soundtrack(t,ch){
  const idx=Math.floor(t/phrase)%chords.length, local=t%phrase;
  const bassF=Math.round(hz(chords[idx][0])*trackLength)/trackLength;
  const pulse=Math.pow(Math.max(0,Math.sin(TAU*t/1.5)),2);
  const bassEnv=Math.min(1,local/.4,(phrase-local)/.4);
  let v=pad(t,ch)+.085*bassEnv*(.5+.5*pulse)*Math.sin(TAU*bassF*t);
  // Sparse, muted resonant accents; irregular pitch selection is original.
  for(const [offset,note] of [[.5,0],[2.75,3],[4.4,2]]){
    const age=local-offset-(ch?.035:0);
    if(age>=0&&age<1.25){
      const freq=hz(chords[idx][note+1]+12),e=Math.min(1,age/.018)*Math.exp(-age*4)*Math.min(1,(1.25-age)/.1);
      v+=.045*e*(Math.sin(TAU*freq*age)+.26*Math.sin(TAU*freq*2.01*age));
    }
  }
  // A very small periodic breath adds movement, not a competing beat.
  return v*(.92+.08*Math.sin(TAU*t/12));
}
await writeWav('level-01-ambient.wav',trackLength,2,soundtrack);

/** Cat-like placeholder voice via a moving vowel formant and gliding pitch.
 * The harmonic resonances approximate a meow; these are not recordings of Ash
 * or Mochi. Each has a distinct pitch, contour and duration. */
async function meow(name,duration,base,rise,variant){
  let phase=0;const noise=random(Math.round(base));
  await writeWav(name,duration,1,t=>{
    const u=t/duration;
    const pitch=base*(.82+rise*Math.sin(Math.PI*u)+.13*Math.sin(TAU*u*1.2+variant*.4))*
      (1+.025*Math.sin(TAU*19*t));
    phase+=TAU*pitch/rate;
    const open=Math.sin(Math.PI*clamp((u-.08)/.89));
    const formant1=430+520*open, formant2=1850-820*u, formant3=2700-170*u;
    let v=0;
    for(let h=1;h<=Math.min(15,Math.floor(rate/2/pitch));h++){
      const f=pitch*h;
      const resonance=.45*Math.exp(-(((f-formant1)/440)**2))+.44*Math.exp(-(((f-formant2)/520)**2))+
        .13*Math.exp(-(((f-formant3)/600)**2));
      v+=Math.sin(h*phase+.2*h)*(.2+resonance)/Math.pow(h,.88);
    }
    const amplitude=Math.pow(clamp(env(t,duration,.055,.16)),.65)*
      (.75+.25*Math.sin(Math.PI*u))*(1+.06*Math.sin(TAU*23*t));
    return .43*amplitude*(v+.035*noise());
  });
}
await meow('ash-meow-01.wav',.66,430,.38,0);
await meow('ash-meow-02.wav',.90,465,.56,1);
await meow('mochi-meow-01.wav',.49,640,.47,0);
await meow('mochi-meow-02.wav',.76,710,.60,1);

/** Existing gameplay cues are now also external, replaceable sound assets. */
async function effect(file,d,tones,noiseLevel=0,smooth=.2){
  const rng=random(60+file.length);let filtered=0;
  await writeWav(file,d,1,t=>{
    filtered+=(rng()-filtered)*smooth;
    let v=noiseLevel*filtered;
    for(const [start,end,amp,delay=0,length=d] of tones){
      const a=t-delay;if(a<0||a>=length)continue;
      const phase=TAU*(start*a+(end-start)*a*a/(2*length));
      v+=amp*clamp(env(a,length,.012,Math.min(.13,length*.45)))*Math.sin(phase);
    }
    return v*clamp(env(t,d,.008,Math.min(.1,d*.45)));
  });
}
await effect('step.wav',.085,[],.32,.19);
await effect('sprint.wav',.07,[],.45,.26);
await effect('pickup.wav',.30,[[520,740,.22,0,.18],[880,1040,.16,.12,.18]]);
await effect('heal.wav',.36,[[380,600,.2,0,.24],[680,800,.14,.12,.24]]);
await effect('hurt.wav',.24,[[145,67,.21]],.29,.12);
await effect('alert.wav',.46,[[92,48,.16]],.25,.07);
await effect('switch.wav',.10,[[440,540,.13]]);
await effect('won.wav',.75,[[330,440,.19,0,.42],[550,650,.14,.24,.51]]);
await effect('lost.wav',.65,[[180,55,.2]],.05,.05);
const wind=random(492);let low=0;
await writeWav('wind-ambient.wav',8,1,t=>{
  low+=(wind()-low)*.025;
  return .22*low*(.7+.3*Math.sin(TAU*t/4))*
    Math.min(1,t/.12,(8-t)/.12);
});

/** Muffled distant siren and three knocks outside the home; original cue. */
const knockNoise=random(941);let knockLow=0,sirenPhase=0;
await writeWav('home-warning.wav',4.2,1,t=>{
  sirenPhase+=TAU*(460+110*Math.sin(TAU*t*.42))/rate;
  knockLow+=(knockNoise()-knockLow)*.08;
  let v=.11*Math.sin(sirenPhase)*Math.min(1,t/.6,(4.2-t)/.7);
  for(const start of [1.35,1.91,2.82]){
    const a=t-start;
    if(a>=0&&a<.45)v+=Math.exp(-a*14)*Math.min(1,a/.012)*(.23*Math.sin(TAU*61*a)+.33*knockLow);
  }
  return v;
});
