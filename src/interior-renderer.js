/** Original pixel-art home backdrop, drawn once per scene. The floor plan
 * is fictional, so it does not depict the user's actual private residence. */
export function makeHomeCanvas(level){
  const canvas=document.createElement('canvas');
  canvas.width=level.width;canvas.height=level.height;
  const ctx=canvas.getContext('2d');
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  box(0,0,level.width,level.height,'#4d5d46');
  // Backyard fence, grass, paving and sheltered front step.
  for(let x=16;x<level.width-20;x+=28){box(x,5,20,6,'#625a45');box(x,5,3,18,'#837659');}
  box(332,490,96,70,'#8b8b76');
  for(let y=492;y<560;y+=16)box(332,y,96,1,'#717464');
  for(const [x,y] of [[86,63],[665,60],[38,240],[719,250],[190,520],[580,520]]){
    box(x-5,y,10,15,'#5a503d');box(x-15,y-16,30,20,'#354936');box(x-10,y-21,20,14,'#61764d');
  }
  const r=level.rooms;
  box(r.x+5,r.y+7,r.w,r.h,'#313d31');
  box(r.x,r.y,r.w,r.h,'#967e63');
  // Timber boards and cooler kitchen tile.
  for(let y=r.y+14;y<r.y+r.h;y+=12){
    box(r.x+12,y,r.w-24,1,'#806951');
    for(let x=r.x+12+(y%24?28:0);x<r.x+r.w-12;x+=56)box(x,y,1,12,'#887259');
  }
  box(474,134,212,213,'#b2ad94');
  for(let y=134;y<347;y+=20)box(474,y,212,1,'#9d9a85');
  for(let x=474;x<686;x+=20)box(x,134,1,213,'#9d9a85');
  // Living-room rug, bedroom rug, pet dishes and scattered toy.
  box(102,221,170,99,'#665d56');box(108,227,158,87,'#807562');
  box(110,229,154,3,'#a99a79');box(110,309,154,3,'#a99a79');
  box(105,351,138,110,'#726b5c');
  box(447,402,25,16,'#6d665d');box(450,405,9,9,'#9eb8c0');box(462,405,8,8,'#b39b73');
  box(295,220,8,5,'#b67e57');
  for(const f of level.furniture){
    const {x,y,w,h,kind}=f;box(x+4,y+5,w,h,'#4a413855');
    if(kind==='sofa'){
      box(x,y,w,h,'#656d67');box(x+7,y+9,w-14,h-15,'#a2a399');
      for(let i=1;i<=2;i++)box(x+i*w/3,y+10,2,h-18,'#777f73');
      box(x+4,y+4,w-8,8,'#535c55');box(x,y,7,h,'#747c71');box(x+w-7,y,7,h,'#747c71');
    } else if(kind==='bed'){
      box(x,y,w,h,'#594e42');box(x+4,y+4,w-8,h-8,'#ded8c4');
      box(x+8,y+8,w/2-13,22,'#eae5d6');box(x+w/2+5,y+8,w/2-13,22,'#eae5d6');
      box(x+4,y+34,w-8,h-38,'#778b87');box(x+4,y+37,w-8,5,'#95a6a1');
    } else if(kind==='tv'){
      box(x,y,w,h,'#79654e');box(x+8,y+3,w-16,12,'#313a3c');box(x+12,y+5,w-24,2,'#536267');
    } else if(kind==='counter'){
      box(x,y,w,h,'#625947');box(x+3,y+3,w-6,h-6,'#c3bea9');
      if(w>h){box(x+15,y+9,35,18,'#596c6a');box(x+19,y+11,27,14,'#9aa8a3');box(x+w-50,y+8,33,23,'#555b54');for(let j=0;j<4;j++)box(x+w-46+(j%2)*15,y+11+Math.floor(j/2)*10,8,7,'#343b37');}
    } else {
      box(x,y,w,h,'#675746');box(x+4,y+4,w-8,h-8,'#a38b6d');
      if(kind==='table'){box(x+10,y+10,16,16,'#d4c1a1');box(x+w-26,y+h-26,16,16,'#d4c1a1');}
      if(kind==='shelf'||kind==='dresser'){for(let i=12;i<h-5;i+=20)box(x+4,y+i,w-8,2,'#5e5547');}
    }
  }
  for(const wall of level.walls){
    box(wall.x,wall.y,wall.w,wall.h,'#504d43');
    box(wall.x,wall.y,wall.w,4,'#b5ac95');
  }
  for(const w of level.windows){
    box(w.x,w.y,w.w,w.h,'#60777c');box(w.x+3,w.y+3,w.w-6,w.h-6,'#a4c7c5');
    box(w.x+w.w/2-2,w.y,4,w.h,'#6a8585');
    box(w.x,w.y+w.h-2,w.w,2,'#d3d7c3');
  }
  const d=level.door;box(d.x,d.y,d.w,d.h,'#795e43');box(d.x+3,d.y+2,d.w-6,d.h-4,'#ad8d65');
  box(d.x+d.w-11,d.y+5,4,4,'#e0d2a4');
  return canvas;
}

/** A small pulse marks the correct exit only after the danger is established. */
export function drawHomeExit(ctx,opening,elapsed){
  if(opening.stage!=='escape')return;
  const r=opening.level.exitZone;
  ctx.save();
  ctx.fillStyle='#9db77926';ctx.fillRect(r.x,r.y,r.w,r.h);
  ctx.strokeStyle='#d8e4ac';ctx.setLineDash([5,4]);ctx.strokeRect(r.x+.5,r.y+.5,r.w-1,r.h-1);
  ctx.setLineDash([]);ctx.fillStyle='#f1eac9';ctx.font='bold 10px monospace';ctx.textAlign='center';
  ctx.fillText('FRONT DOOR',r.x+r.w/2,r.y+13);
  const y=r.y+22+Math.sin(elapsed*4)*2;
  ctx.fillRect(r.x+r.w/2-1,y,3,10);ctx.fillRect(r.x+r.w/2-6,y+8,13,3);ctx.fillRect(r.x+r.w/2-3,y+11,7,3);
  ctx.restore();
}
