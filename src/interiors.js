/** Reusable interior geometry. Artwork uses the same rectangles as collision. */
export function createHomeLevel(){
  const rooms={x:60,y:120,w:640,h:370};
  const walls=[
    {x:60,y:120,w:640,h:14}, {x:60,y:120,w:14,h:370},
    {x:686,y:120,w:14,h:370}, {x:60,y:476,w:640,h:14},
    // Bedroom divider, with a generous doorway into the living room.
    {x:260,y:330,w:12,h:42},{x:260,y:430,w:12,h:46},
    {x:74,y:330,w:186,h:10}
  ];
  const furniture=[
    {kind:'sofa',x:112,y:162,w:132,h:48},
    {kind:'coffee',x:142,y:245,w:74,h:35},
    {kind:'tv',x:275,y:151,w:86,h:22},
    {kind:'bed',x:105,y:365,w:110,h:82},
    {kind:'dresser',x:78,y:345,w:22,h:83},
    {kind:'counter',x:494,y:139,w:181,h:38},
    {kind:'counter',x:642,y:177,w:33,h:86},
    {kind:'table',x:516,y:253,w:92,h:67},
    {kind:'shelf',x:635,y:370,w:38,h:78}
  ];
  return {
    kind:'home',width:760,height:560,rooms,walls,furniture,
    windows:[{x:390,y:120,w:100,h:14},{x:100,y:120,w:130,h:14}],
    exitZone:{x:330,y:435,w:100,h:42},door:{x:345,y:476,w:70,h:14},
    obstacles:[...walls,...furniture],spawn:[{x:400,y:230},{x:355,y:230}],
    zombies:[],pickups:[],overpasses:[],roads:[],houses:[],safeZone:null
  };
}
