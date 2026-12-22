import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Input} from '../src/input.js';

/** Simulate touch input and native selection events without a browser. */
function control(key) {
  const handlers = new Map();
  return {
    dataset: {key},
    captured: null,
    addEventListener(type,fn) {
      if(!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    setPointerCapture(id) { this.captured = id; },
    emit(type, pointerId=1) {
      const event={pointerId,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};
      for(const fn of handlers.get(type)||[])fn(event);
      return event;
    }
  };
}

test('game controls suppress native selection and long-press menus without suppressing button activation',()=>{
  const up=control('ArrowUp'), sprint=control('Shift'), switchButton=control(), area=control(), pageText=control();
  const oldWindow=globalThis.window,oldDocument=globalThis.document;
  globalThis.window={addEventListener(){}};
  globalThis.document={querySelectorAll(selector){
    return selector==='[data-key]' ? [up,sprint] : [up,sprint,switchButton,area];
  }};
  try {
    const input=new Input(()=>{},()=>{});
    for(const button of [up,sprint,switchButton,area]){
      for(const event of ['contextmenu','selectstart','dragstart']){
        assert.equal(button.emit(event).defaultPrevented,true);
      }
    }
    assert.equal(pageText.emit('selectstart').defaultPrevented,false);
    assert.equal(switchButton.emit('pointerdown').defaultPrevented,false);
    assert.equal(switchButton.emit('click').defaultPrevented,false);
    assert.equal(up.emit('pointerdown',1).defaultPrevented,true);
    assert.equal(up.captured,1);
    sprint.emit('pointerdown',2);
    assert.deepEqual(input.read(),{dx:0,dy:-1,sprint:true});
    sprint.emit('pointercancel',2);
    assert.deepEqual(input.read(),{dx:0,dy:-1,sprint:false});
    up.emit('lostpointercapture',1);
    assert.deepEqual(input.read(),{dx:0,dy:0,sprint:false});
  } finally {
    globalThis.window=oldWindow;
    globalThis.document=oldDocument;
  }
});
