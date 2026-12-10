// Guest access: the tunnel address is read from the log, and the exposure check passes only for an invitation-only server.
import assert from 'node:assert/strict';
import {tunnelUrl,exposureCheck} from '../tools/beta-access.mjs';
import {createServer,openStore,loadEngine} from '../server/rooms-server.mjs';

assert.equal(tunnelUrl('INF |  https://three-words-here.trycloudflare.com  |'),'https://three-words-here.trycloudflare.com');
assert.equal(tunnelUrl('failed to request https://api.trycloudflare.com/tunnel'),null,'the API address is not a tunnel');
assert.equal(tunnelUrl('nada ainda'),null);

const {E,K}=loadEngine();
async function check(opts){
 const db=openStore(),srv=createServer({db,E,K,staticDir:process.cwd()+(process.platform==='win32'?'\\tests':'/tests'),...opts});
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
 try{return await exposureCheck('http://127.0.0.1:'+srv.address().port)}finally{srv.closeAllConnections();await new Promise(ok=>srv.close(ok));db.close()}
}
assert.deepEqual(await check({invites:true}),[],'invitation-only server passes');
assert.ok((await check({testAuth:true})).length>0,'the test login must be refused for guests');
assert.ok((await check({})).length>0,'a server without sign-in is not accepted');
console.log('beta-access: ok');
