// NEXUS LIVE stream: relays the Chromium screencast (CDP Page.startScreencast) of the page the Live Demo is ALREADY
// driving to the DOM MONITOR as MJPEG over HTTP on 127.0.0.1. No second browser, nothing written per frame:
// only the most recent frame is kept in memory and late frames are dropped (backpressure). The screencast runs only
// while someone is watching, pauses under memory pressure and adapts quality/size to the measured delivery.
// Fallback (labelled): spaced in-memory screenshots when CDP is unavailable. Off in remote CI.
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';

// quality ladder: [jpeg quality, max width, max fps]; index 0 is the best. The fps cap is enforced at the source: the
// ACK of a frame is delayed until the next slot, and Chromium encodes no new frame before the ACK (measured: an
// uncapped screencast reached 65 fps and saturated the CPU during the Live Demo).
export const LEVELS=[[70,1280,30],[60,960,30],[50,800,20],[45,640,15]];
const BOUNDARY='nexusframe';
export const disabledReason=env=>env.NEXUS_NO_LIVE?'desligado (NEXUS_NO_LIVE)':(env.GITHUB_ACTIONS||env.CI)?'desligado no CI remoto':null;

// adaptive decision from measurements only: drops, event-loop lag (ms) and memory
export function nextLevel(level,{drops=0,lagMs=0,memOk=true}){
 if(!memOk)return {level,pause:true};
 if(drops>2||lagMs>80)return {level:Math.min(LEVELS.length-1,level+1),pause:false};
 if(drops===0&&lagMs<25&&level>0)return {level:level-1,pause:false};
 return {level,pause:false};
}
// only accept requests addressed to the loopback host (blocks DNS rebinding) and carrying the token
export function allowed(req,port,token){
 const h=String(req.headers.host||'');if(h!==`127.0.0.1:${port}`&&h!==`localhost:${port}`)return false;
 const u=new URL(req.url,'http://x');return u.searchParams.get('token')===token||req.headers['x-nexus-token']===token;
}

export async function createLiveStream({getPage,getState=()=>({}),dir,memOk=()=>true,env=process.env,log=()=>{},adaptMs=3000}){
 const off=disabledReason(env);if(off){log('NEXUS LIVE: '+off);return null}
 const token=randomBytes(18).toString('hex'),clients=new Set();
 let lastAck=0,last=null,lastAt=0,level=1,session=null,sessPage=null,casting=false,mode='screencast',paused=null,fallbackTimer=null,stopping=false;
 const stamps=[];let latency=null,drops=0,sent=0;
 const fps=()=>{const t=Date.now();while(stamps.length&&t-stamps[0]>2000)stamps.shift();return Math.round(stamps.length/2)};
 const push=buf=>{last=buf;lastAt=Date.now();stamps.push(lastAt);
  const head=`--${BOUNDARY}\r\nContent-Type: image/jpeg\r\nContent-Length: ${buf.length}\r\n\r\n`;
  for(const c of clients){if(c.writableLength>512*1024){drops++;continue}c.write(head);c.write(buf);c.write('\r\n');sent++}};
 async function ensureSession(){const p=getPage();if(!p||p.isClosed?.())return null;if(session&&sessPage===p)return session;
  try{session?.detach?.().catch(()=>{})}catch{}casting=false;
  try{session=await p.context().newCDPSession(p);sessPage=p;mode='screencast';
   session.on('Page.screencastFrame',f=>{const gap=1000/LEVELS[level][2],t=Date.now(),wait=Math.max(0,lastAck+gap-t);lastAck=t+wait;
    setTimeout(()=>session.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{}),wait);
    if(f.metadata?.timestamp)latency=Math.max(0,Math.round(Date.now()-f.metadata.timestamp*1000));push(Buffer.from(f.data,'base64'))});
   return session}catch(e){session=null;sessPage=p;mode='fallback';log('NEXUS LIVE: screencast indisponível, usando capturas espaçadas: '+e.message);return null}}
 async function start(){if(stopping||paused||!clients.size)return;const s=await ensureSession();
  if(s){if(casting)return;const [q,w]=LEVELS[level];try{await s.send('Page.startScreencast',{format:'jpeg',quality:q,maxWidth:w,maxHeight:Math.round(w*9/16),everyNthFrame:1});casting=true}catch(e){log('NEXUS LIVE: startScreencast falhou: '+e.message)}}
  else if(mode==='fallback'&&!fallbackTimer){const shot=async()=>{const p=getPage();if(!p||p.isClosed?.()||!clients.size)return;try{push(await p.screenshot({type:'jpeg',quality:LEVELS[level][0],scale:'css',timeout:3000}))}catch{}};fallbackTimer=setInterval(shot,2000);shot()}}
 async function stop(){if(fallbackTimer){clearInterval(fallbackTimer);fallbackTimer=null}if(session&&casting){casting=false;await session.send('Page.stopScreencast').catch(()=>{})}}
 // event-loop lag probe (cheap) + adaptation
 let lag=0,tPrev=Date.now();const probe=setInterval(()=>{const t=Date.now();lag=Math.max(lag,t-tPrev-200);tPrev=t},200);probe.unref();
 const adapt=setInterval(async()=>{if(!clients.size){await stop();return}
  const d=nextLevel(level,{drops,lagMs:lag,memOk:memOk()});drops=0;lag=0;
  if(d.pause){if(!paused){paused='memória abaixo do piso';await stop();log('NEXUS LIVE: pausado por memória')}return}
  if(paused){paused=null}
  if(d.level!==level){level=d.level;await stop()}
  // also re-attaches when the Live Demo replaced its page
  if(getPage()!==sessPage)await stop();await start()},adaptMs);adapt.unref();
 const state=()=>({...getState(),mode:paused?'pausado':mode,paused,fps:casting||fallbackTimer?fps():0,latencyMs:latency,quality:LEVELS[level][0],width:LEVELS[level][1],maxFps:LEVELS[level][2],viewers:clients.size,lastFrameAt:lastAt||null,sent});
 const server=http.createServer((req,res)=>{
  if(!allowed(req,port,token)){res.writeHead(403);res.end();return}
  const u=new URL(req.url,'http://x');res.setHeader('cache-control','no-store');res.setHeader('x-content-type-options','nosniff');
  if(u.pathname==='/state'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(state()));return}
  if(u.pathname==='/stream.mjpg'){res.writeHead(200,{'content-type':`multipart/x-mixed-replace; boundary=${BOUNDARY}`,connection:'close'});res.flushHeaders();
   clients.add(res);if(last){res.write(`--${BOUNDARY}\r\nContent-Type: image/jpeg\r\nContent-Length: ${last.length}\r\n\r\n`);res.write(last);res.write('\r\n')}
   req.on('close',()=>{clients.delete(res);if(!clients.size)stop()});start();return}
  res.writeHead(404);res.end()});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 const info=join(dir,'stream.json');mkdirSync(dir,{recursive:true});writeFileSync(info+'.tmp',JSON.stringify({port,token,pid:process.pid,startedAt:new Date().toISOString()}));renameSync(info+'.tmp',info);
 log(`NEXUS LIVE: transmissão local em 127.0.0.1:${port}`);
 return {port,token,state,push,
  // keeps ONE final frame for "última execução" (written once, at the end)
  async close(){stopping=true;clearInterval(adapt);clearInterval(probe);await stop();for(const c of clients)c.end();server.close();
   try{unlinkSync(info)}catch{}
   if(last){try{writeFileSync(join(dir,'last.jpg'),last);writeFileSync(join(dir,'last.json'),JSON.stringify({at:new Date(lastAt).toISOString(),...getState()}))}catch{}}}};
}
