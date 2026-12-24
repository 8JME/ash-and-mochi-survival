# Audio asset pack

The active asset pack includes user-supplied title and gameplay MP3s plus original synthesized ambience, meows, and effects. The meows are placeholders, not actual recordings of Ash and Mochi.

## Replace a sound

1. Copy the new file into this folder.
2. Either use the exact existing filename (with the same file format) or change the corresponding src path in src/audio-assets.js to the new filename.
3. Run npm run build for an updated offline HTML; refresh the local development server to hear replacements in the modular version.
4. Use npm test to verify the package. Browser playback of a new audio codec must be tested on the target browser.

WAV, MP3, OGG, M4A, AAC and FLAC can be embedded. WAV is recommended for short effects and MP3 or OGG for longer music, depending on browser support. A seamless loop is recommended for music. The generator never overwrites existing files without the explicit --force argument.

| File | Use |
|---|---|
| title-screen.mp3 | User-supplied Substrate Decay, title/start screen only (169.6 seconds) |
| level1-background.mp3 | User-supplied Level 1 background music, gameplay only (213.1 seconds) |
| level-01-ambient.wav | Previously generated 48-second soundtrack, retained as an inactive alternate |
| wind-ambient.wav | Low atmospheric wind loop |
| ash-meow-01.wav | Ash's treat voice |
| ash-meow-02.wav | Ash's other power-up voice |
| mochi-meow-01.wav | Mochi's treat voice |
| mochi-meow-02.wav | Mochi's other power-up voice |
| step.wav / sprint.wav | Walking and sprinting paw sounds |
| pickup.wav / heal.wav | Survival points / first-aid cue |
| alert.wav / hurt.wav | Zombie alert / damage |
| switch.wav | Character switch |
| won.wav / lost.wav | Level result |

All generated WAV files are 24 kHz PCM 16-bit, with stereo alternate music and mono effects. The supplied MP3 tracks are stereo 48 kHz. The alternate WAV soundtrack and meows are synthesized, not field recorded. The sound engine has separately adjustable music, effects and voices, plus master volume/mute. Change per-clip gain in src/audio-assets.js if replacement recordings need balancing.

## Regenerate defaults

npm run generate:audio creates missing files only.

npm run generate:audio -- --force will overwrite the default filenames. Do not run this when you want to preserve custom recordings.

### v0.9.0 opening cue

`home-warning.wav` is an original 4.2-second procedural distant siren and knock cue, played once when the backyard disturbance begins. Replace it through the manifest's `homeWarning` mapping if a custom recording is preferred. The existing title and Level 1 music remain untouched.


### v0.10.0 accepted human encounter checkpoint

No soundtrack, meow or sound asset changes. The active manifest contains 17 clips, including the home warning. Visual alerts apply to eligible cat or human pursuit; the existing audible alert and hurt cues remain cat-directed. Human transformations introduce no new sound. Preserve supplied recordings and the existing manifest; use authorized audio replacements rather than regenerating approved tracks. Physical playback/loop/mobile and comparative performance confirmation remains separate B.6 QA.
