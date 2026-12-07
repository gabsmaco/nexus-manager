// Runs the COL tick simulation off the main thread and streams the positions to the battle view (ui-battle3d.js).
// Protocol. Page -> worker: {type:'start',seed,picks,mods,speed,base} | {type:'speed',speed} | {type:'skip'}.
// Worker -> page: {type:'ready',unitIds} | {type:'sample',sample} | {type:'progress',tick} | {type:'done',result} | {type:'error',message}.
// Same seed and picks = same match, whatever the speed: speed only changes how fast ticks are fed, never what happens.
(function(){
  const post=(m)=>self.postMessage(m);
  let sim=null,speed=1,timer=0,skipping=false;
  const STEP_MS=100,TICKS_PER_SEC=20;
  async function start(m){
    try{
      const base=m.base||'./';
      if(typeof ColSim==='undefined')importScripts(base+'col-sim.js');
      const get=(f,t)=>fetch(base+'map/'+f).then(r=>{if(!r.ok)throw new Error('mapa '+f+' '+r.status);return r[t]()});
      const manifest=await get('manifest.json','json'),layout=await get('gameplay.json','json'),navigation=await get(manifest.navigation,'arrayBuffer');
      sim=ColSim.createDomSim({layout,manifest,navigation},m.seed>>>0,m.picks,m.mods);speed=m.speed||1;skipping=false;
      post({type:'ready',unitIds:sim.unitIds});post({type:'sample',sample:sim.sample()});loop();
    }catch(e){post({type:'error',message:String(e&&e.message||e)})}
  }
  function finishNow(){clearTimeout(timer);post({type:'done',result:sim.finish()})}
  function loop(){
    clearTimeout(timer);if(!sim)return;
    if(sim.done())return finishNow();
    if(skipping){let n=0;while(!sim.done()&&n++<40)sim.step(200);post({type:'progress',tick:sim.sample().tick});timer=setTimeout(loop,0);return}
    sim.step(Math.max(1,Math.round(TICKS_PER_SEC*speed*STEP_MS/1000)));post({type:'sample',sample:sim.sample()});
    timer=setTimeout(loop,STEP_MS);
  }
  self.onmessage=(e)=>{const m=e.data||{};
    if(m.type==='start')start(m);
    else if(m.type==='speed')speed=Math.max(0.25,Math.min(8,+m.speed||1));
    else if(m.type==='skip'&&sim){skipping=true;loop()}
  };
})();
