/** Translate keyboard/touch controls into intent; no game rules belong here. */
export class Input {
  constructor(onSwitch, onReset, isPlaying=()=>true) {
    this.keys = new Set();
    const movement = new Set(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Shift']);
    const keyName = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    window.addEventListener('keydown', e => {
      if(!isPlaying())return; // Preserve normal keyboard navigation on the title screen.
      const key = keyName(e);
      if (movement.has(key) || key === 'Tab') e.preventDefault();
      if (key === 'Tab' && !e.repeat) onSwitch();
      else if (key === 'r' && !e.repeat) onReset();
      else if (movement.has(key)) this.keys.add(key);
    });
    window.addEventListener('keyup', e => this.keys.delete(keyName(e)));
    window.addEventListener('blur', () => this.clear());
    // Suppress native selection/callout events only on game interaction areas.
    // Do not cancel pointer/click events on ordinary buttons: that would break
    // Continue, Switch cat, menu actions and accessibility activation.
    document.querySelectorAll('button, .touch, .actions, .sound-controls, #game').forEach(control => {
      for(const event of ['contextmenu', 'selectstart', 'dragstart']) {
        control.addEventListener(event, e => e.preventDefault());
      }
    });
    document.querySelectorAll('[data-key]').forEach(button => {
      const key = button.dataset.key;
      button.addEventListener('pointerdown', e => {
        if(!isPlaying())return;
        e.preventDefault(); button.setPointerCapture(e.pointerId); this.keys.add(key);
      });
      for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event, () => this.keys.delete(key));
    });
  }
  clear() { this.keys.clear(); }
  read() {
    const any = (...keys) => keys.some(k => this.keys.has(k));
    return {
      dx: Number(any('d','ArrowRight')) - Number(any('a','ArrowLeft')),
      dy: Number(any('s','ArrowDown')) - Number(any('w','ArrowUp')),
      sprint: any('Shift')
    };
  }
}
