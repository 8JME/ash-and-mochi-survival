import { CONFIG } from './config.js';

/**
 * Level 1 uses explicit rectangular collision geometry. Visual decoration lives
 * separately in world-renderer.js; adding scenery need not affect gameplay.
 * All coordinates are fictional and represent no real neighborhood.
 */
export function createLevel() {
  const houses = [
    { x: 88, y: 580, w: 175, h: 120, color: '#576762', name: 'Home' },
    { x: 335, y: 580, w: 180, h: 120, color: '#756659' },
    { x: 92, y: 250, w: 175, h: 125, color: '#6b736b' },
    { x: 335, y: 250, w: 175, h: 125, color: '#6e6257' },
    { x: 725, y: 580, w: 190, h: 120, color: '#586b69' },
    { x: 1010, y: 580, w: 180, h: 120, color: '#776759' },
    { x: 725, y: 250, w: 190, h: 125, color: '#626e59' },
    { x: 1010, y: 250, w: 180, h: 125, color: '#655b55' },
    { x: 1380, y: 580, w: 180, h: 120, color: '#6b7467' },
    // Smaller, irregularly placed outbuildings give the perimeter a lived-in feel.
    { x: 42, y: 868, w: 112, h: 76, color: '#69665a', perimeter: true },
    { x: 1605, y: 575, w: 70, h: 120, color: '#656d64', perimeter: true }
  ];
  const vehicles = [
    { x: 265, y: 460, w: 70, h: 30, color: '#805b50' },
    { x: 465, y: 797, w: 68, h: 29, color: '#566e72' },
    { x: 595, y: 320, w: 29, h: 72, color: '#665d56' },
    { x: 890, y: 464, w: 70, h: 30, color: '#6e726f' },
    { x: 1267, y: 638, w: 29, h: 69, color: '#596a5e' }
  ];
  const barriers = [
    { x: 565, y: 478, w: 24, h: 48 },
    { x: 608, y: 478, w: 24, h: 48 },
    { x: 1170, y: 445, w: 48, h: 18 },
    { x: 1310, y: 410, w: 19, h: 46 }
  ];
  // Property boundaries stop at the grass lots. Street closures are separate
  // obstacles, wholly on asphalt, with visible gaps from permanent masonry.
  const boundaries = [
    { x: 12, y: 185, w: 14, h: 185, kind: 'fence', zone: 'lot' },
    { x: 12, y: 550, w: 22, h: 178, kind: 'brick', zone: 'lot' },
    { x: 12, y: 883, w: 22, h: 65, kind: 'brick', zone: 'lot' },
    { x: 166, y: 924, w: 204, h: 13, kind: 'fence', zone: 'lot' },
    { x: 1693, y: 548, w: 14, h: 177, kind: 'fence', zone: 'lot' },
    { x: 1583, y: 892, w: 122, h: 16, kind: 'brick', zone: 'lot' },
    // Offset from the property line, not a continuation of either lot wall.
    { x: 40, y: 434, w: 16, h: 74, kind: 'brick', zone: 'street', barbed: true },
    { x: 49, y: 768, w: 18, h: 80, kind: 'roadblock', zone: 'street' },
    { x: 1668, y: 434, w: 22, h: 74, kind: 'roadblock', zone: 'street' }
  ];
  const safeHouse = { x: 1450, y: 96, w: 186, h: 117, color: '#617962', name: 'Safe house' };
  const safeZone = { x: 1494, y: 210, w: 100, h: 65 };
  // The north–south raised road crosses the lower east–west road.
  // Ramps stay solid from the sides; elevation transitions open their end entrances.
  const overpasses = [{
    id: 'south-overpass',
    deck: { x: 550, y: 730, w: 114, h: 155 },
    ramps: [{ x: 550, y: 690, w: 114, h: 40 }, { x: 550, y: 885, w: 114, h: 40 }],
    piers: [{ x: 554, y: 734, w: 14, h: 16 }, { x: 646, y: 734, w: 14, h: 16 },
      { x: 554, y: 868, w: 14, h: 15 }, { x: 646, y: 868, w: 14, h: 15 }]
  }];
  return {
    ...CONFIG.world,
    houses, vehicles, barriers, boundaries, safeHouse, safeZone, overpasses,
    roads: [
      { x: 0, y: 418, w: 1728, h: 108, axis: 'horizontal' },
      { x: 0, y: 752, w: 1728, h: 112, axis: 'horizontal' },
      { x: 550, y: 0, w: 114, h: 690, axis: 'vertical' },
      { x: 550, y: 925, w: 114, h: 35, axis: 'vertical' },
      { x: 1230, y: 0, w: 114, h: 960, axis: 'vertical' }
    ],
    obstacles: [...houses, ...vehicles, ...barriers, ...boundaries, safeHouse,
      ...overpasses.flatMap(bridge => [...bridge.ramps, ...bridge.piers])],
    spawn: [{ x: 178, y: 729 }, { x: 137, y: 727 }],
    // Eight non-overlapping, unobstructed spots behind the exterior home.
    backyardSpawns: [
      {x:108,y:550},{x:148,y:550},{x:188,y:550},{x:228,y:550},
      {x:128,y:520},{x:168,y:520},{x:208,y:520},{x:248,y:520}
    ],
    // Independent NPC exits are now offset from the blocked former road ends.
    humanExits: {
      west: {x:12,y:382,w:31,h:24},
      east: {x:1670,y:770,w:45,h:65}
    },
    humans: [
      {id:'blueJacket',label:'Blue jacket',x:305,y:630,exit:'west',route:[{x:305,y:727},{x:70,y:727},{x:70,y:394},{x:36,y:394}]},
      {id:'gray',label:'Gray',x:460,y:735,exit:'west',route:[{x:305,y:735},{x:70,y:727},{x:70,y:394},{x:36,y:394}]},
      {id:'olive',label:'Olive',x:1030,y:462,exit:'east',route:[{x:1100,y:495},{x:1218,y:495},{x:1335,y:495},{x:1583,y:495},{x:1583,y:718},{x:1680,y:800}]},
      {id:'burgundy',label:'Burgundy',x:1215,y:565,exit:'east',route:[{x:1220,y:510},{x:1335,y:495},{x:1583,y:495},{x:1583,y:718},{x:1680,y:800}]}
    ],
    zombies: [
      { x: 430, y: 530 }, { x: 590, y: 642 }, { x: 700, y: 455 },
      { x: 980, y: 410 }, { x: 1140, y: 805 }, { x: 1285, y: 350 },
      { x: 1430, y: 462 }, { x: 1510, y: 342 }
    ],
    pickups: [
      { x: 370, y: 724, kind: 'treat' }, { x: 470, y: 404, kind: 'score' },
      { x: 685, y: 690, kind: 'treat' }, { x: 963, y: 535, kind: 'health' },
      { x: 1120, y: 225, kind: 'score' }, { x: 1377, y: 295, kind: 'score' }
    ]
  };
}
