/** Calculate a pixel-art viewport at a consistent scale while showing more of
 * the world on larger screens. Preserve the container aspect ratio, capped
 * to world dimensions so source cropping cannot exceed the level map. */
export function computeViewport(cssWidth,cssHeight,world) {
  const w=Math.max(1,cssWidth),h=Math.max(1,cssHeight);
  const scale=Math.max(1.1,w/world.width,h/world.height);
  return {width:Math.max(1,Math.min(world.width,Math.floor(w/scale))),
    height:Math.max(1,Math.min(world.height,Math.floor(h/scale)))};
}
export function resizeViewport(canvas,world) {
  if(!canvas.getBoundingClientRect)return;
  const rect=canvas.getBoundingClientRect();
  if(rect.width<1||rect.height<1)return;
  const size=computeViewport(rect.width,rect.height,world);
  if(canvas.width!==size.width||canvas.height!==size.height){
    canvas.width=size.width;canvas.height=size.height;
    canvas.getContext('2d').imageSmoothingEnabled=false;
  }
}
