/**
 * Single source of truth for audio assets and their playback settings.
 * Replace a WAV in assets/audio or change src to an MP3/OGG/M4A path.
 * No gameplay code or renderer needs to change.
 */
export const AUDIO_ASSETS = Object.freeze({
  titleMusic:{title:'Substrate Decay',src:'assets/audio/title-screen.mp3',group:'music',loop:true,scene:'title',gain:.8},
  music:{title:'Level 1 background music',src:'assets/audio/level1-background.mp3',group:'music',loop:true,scene:'gameplay',gain:.8},
  ambience:{src:'assets/audio/wind-ambient.wav',group:'effects',loop:true,scene:'gameplay',gain:.8},
  homeWarning:{src:'assets/audio/home-warning.wav',group:'effects',gain:.75},
  step:{src:'assets/audio/step.wav',group:'effects',gain:.55},
  sprint:{src:'assets/audio/sprint.wav',group:'effects',gain:.55},
  pickup:{src:'assets/audio/pickup.wav',group:'effects',gain:.7},
  heal:{src:'assets/audio/heal.wav',group:'effects',gain:.75},
  hurt:{src:'assets/audio/hurt.wav',group:'effects',gain:.8},
  alert:{src:'assets/audio/alert.wav',group:'effects',gain:.7},
  switch:{src:'assets/audio/switch.wav',group:'effects',gain:.65},
  won:{src:'assets/audio/won.wav',group:'effects',gain:.9},
  lost:{src:'assets/audio/lost.wav',group:'effects',gain:.9},
  ashTreat:{src:'assets/audio/ash-meow-01.wav',group:'voice',gain:.9},
  ashPowerup:{src:'assets/audio/ash-meow-02.wav',group:'voice',gain:.9},
  mochiTreat:{src:'assets/audio/mochi-meow-01.wav',group:'voice',gain:.9},
  mochiPowerup:{src:'assets/audio/mochi-meow-02.wav',group:'voice',gain:.9}
});
