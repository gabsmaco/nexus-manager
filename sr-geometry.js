/* DOM Esports Manager: Summoner's Rift geometry as game facts (own table, no third-party code or art).
   Units: in-game map units, origin at the blue corner, span 14820 on each axis (y grows toward the red side).
   Facts conferred against study material from the owner's archive (study only; provenance recorded locally by the owner).
   Red side = point reflection of blue (x,y) -> (SPAN-x, SPAN-y), except where the in-game tables differ by a few units. */
(function(g){
 const SPAN=14820;
 const blue={
  tower:{top:[[981,10441],[1512,6699],[1169,4287]],mid:[[5846,6396],[5048,4812],[3651,3696]],bot:[[10504,1029],[6919,1483],[4281,1253]],nexus:[[1748,2270],[2177,1807]]},
  inhibitor:{top:[1171,3571],mid:[3203,3208],bot:[3452,1236]},nexus:[1551,1659]};
 const red={
  tower:{top:[[4318,13875],[7943,13411],[10481,13650]],mid:[[8955,8510],[9767,10113],[11134,11207]],bot:[[13866,4505],[13327,8226],[13624,10572]],nexus:[[12611,13084],[13052,12612]]},
  inhibitor:{top:[11261,13676],mid:[11598,11667],bot:[13604,11316]},nexus:[13300,13300]};
 // Jungle camps of the blue side; the red side is the reflection. Epic pits are on the river.
 const camps=[['blue',3821,8003],['gromp',2288,8448],['wolves',3783,6495],['raptors',7061,5325],['red',7762,4011],['krugs',8394,2641]];
 const pits={dragon:[9866,4414],baron:[5007,10471],scuttleBot:[10500,5170],scuttleTop:[4400,9600]};
 // Timers in seconds of match time (first spawn, respawn).
 const timers={blue:[55,300],red:[55,300],gromp:[67,135],wolves:[55,135],raptors:[55,135],krugs:[67,135],scuttle:[175,150],
  drake:[300,300],elder:[null,360],grubs:[480,null],herald:[900,null],baron:[1200,360]};
 const reflect=p=>[SPAN-p[0],SPAN-p[1]];
 const norm=p=>[p[0]/SPAN,1-p[1]/SPAN]; // 0..1, y up on screen, blue base bottom-left
 g.NexusSR={SPAN,blue,red,camps,pits,timers,reflect,norm};
})(typeof window==='undefined'?globalThis:window);
