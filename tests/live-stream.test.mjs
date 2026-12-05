// NEXUS LIVE stream relay (tools/live-stream.mjs) with a fake CDP session: no browser needed.
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtempSync,existsSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {EventEmitter} from 'node:events';
import {createLiveStream,nextLevel,allowed,disabledReason,LEVELS} from '../tools/live-stream.mjs';

// 1. pure rules
assert.equal(disabledReason({GITHUB_ACTIONS:'true'}),'desligado no CI remoto');assert.equal(disabledReason({NEXUS_NO_LIVE:'1'}),'desligado (NEXUS_NO_LIVE)');assert.equal(disabledReason({}),null);
assert.deepEqual(nextLevel(1,{drops:5}),{level:2,pause:false},'drops lower the quality');
assert.deepEqual(nextLevel(1,{lagMs:120}),{level:2,pause:false},'event-loop lag lowers the quality');
assert.deepEqual(nextLevel(1,{drops:0,lagMs:5}),{level:0,pause:false},'healthy raises it');
assert.deepEqual(nextLevel(LEVELS.length-1,{drops:9}),{level:LEVELS.length-1,pause:false},'floor of the ladder');
assert.equal(nextLevel(1,{memOk:false}).pause,true,'memory below the floor pauses');
assert.equal(allowed({headers:{host:'127.0.0.1:5'},url:'/s?token=k'},5,'k'),true);
assert.equal(allowed({headers:{host:'evil.example:5'},url:'/s?token=k'},5,'k'),false,'foreign Host (DNS rebinding) refused');
assert.equal(allowed({headers:{host:'127.0.0.1:5'},url:'/s?token=x'},5,'k'),false,'wrong token refused');
for(const [q,w,f] of LEVELS){assert.ok(q>=40&&q<=75&&w>=640&&w<=1280&&f>=15&&f<=30,"15-30 fps cap")}

// 2. relay with a fake page/session
const sess=new EventEmitter(),calls=[];const ackAt=[];sess.send=async(m,p)=>{calls.push(m);if(m==='Page.screencastFrameAck')ackAt.push(Date.now());return {}};sess.detach=async()=>{};
const page={isClosed:()=>false,context:()=>({newCDPSession:async()=>sess}),screenshot:async()=>Buffer.from('FINAL')};
const dir=mkdtempSync(join(tmpdir(),'ls-'));let mem=true;
const st=await createLiveStream({getPage:()=>page,dir,env:{},memOk:()=>mem,getState:()=>({feature:'Draft',done:3,ok:3,fail:0}),adaptMs:150});
assert.ok(st&&st.port>0);const info=JSON.parse(readFileSync(join(dir,'stream.json'),'utf8'));assert.equal(info.port,st.port);assert.equal(info.pid,process.pid);
const get=(path,headers={})=>new Promise((res,rej)=>{const r=http.get({host:'127.0.0.1',port:st.port,path,headers},res);r.on('error',rej)});
assert.equal((await get('/state')).statusCode,403,'no token');
assert.equal((await get('/state?token='+st.token,{host:'attacker.test'})).statusCode,403,'bad host');
// no viewer -> the screencast was never started
await new Promise(r=>setTimeout(r,200));assert.ok(!calls.includes('Page.startScreencast'),'idle without viewers');
// a viewer connects -> screencast starts, frames arrive as multipart JPEG, every frame is ACKed
const res=await get('/stream.mjpg?token='+st.token);assert.equal(res.statusCode,200);assert.match(res.headers['content-type'],/multipart\/x-mixed-replace/);
let body='';res.setEncoding('latin1');res.on('data',c=>body+=c);
await new Promise(r=>setTimeout(r,50));assert.ok(calls.includes('Page.startScreencast'),'starts on first viewer');
for(let i=0;i<6;i++)sess.emit('Page.screencastFrame',{data:Buffer.from('JPEG'+i).toString('base64'),sessionId:i,metadata:{timestamp:Date.now()/1000-0.03}});
await new Promise(r=>setTimeout(r,400));
assert.equal(calls.filter(c=>c==='Page.screencastFrameAck').length,6,'every frame acknowledged');
for(let i=1;i<ackAt.length;i++)assert.ok(ackAt[i]-ackAt[i-1]>=28,'ACKs spaced: fps capped at the source (<=30)');
assert.ok(body.includes('JPEG5')&&(body.match(/--nexusframe/g)||[]).length>=6,'frames relayed');
const s1=await new Promise(r=>get('/state?token='+st.token).then(x=>{let d='';x.on('data',c=>d+=c).on('end',()=>r(JSON.parse(d)))}));
assert.equal(s1.mode,'screencast');assert.ok(s1.fps>=1,'fps measured from real frames');assert.ok(s1.latencyMs>=0&&s1.latencyMs<1000);assert.equal(s1.viewers,1);assert.equal(s1.feature,'Draft');
// memory below the floor -> paused (stopScreencast), tests unaffected
mem=false;await new Promise(r=>setTimeout(r,400));assert.ok(calls.includes('Page.stopScreencast'));
const s2=await new Promise(r=>get('/state?token='+st.token).then(x=>{let d='';x.on('data',c=>d+=c).on('end',()=>r(JSON.parse(d)))}));assert.equal(s2.mode,'pausado');assert.equal(s2.fps,0);
mem=true;await new Promise(r=>setTimeout(r,400));
// viewer leaves -> screencast stops
const stops=calls.filter(c=>c==='Page.stopScreencast').length;res.destroy();await new Promise(r=>setTimeout(r,100));
assert.ok(calls.filter(c=>c==='Page.stopScreencast').length>stops,'stops when nobody watches');
// close keeps ONE final frame and removes the discovery file
st.push(Buffer.from('FINAL'));await st.close();
assert.ok(!existsSync(join(dir,'stream.json')));assert.equal(readFileSync(join(dir,'last.jpg'),'latin1'),'FINAL');assert.equal(JSON.parse(readFileSync(join(dir,'last.json'),'utf8')).feature,'Draft');
// 3. remote CI: nothing is created
assert.equal(await createLiveStream({getPage:()=>page,dir,env:{CI:'true'}}),null);
console.log('live-stream ok');
