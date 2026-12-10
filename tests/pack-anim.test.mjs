// Pack animation switch (02-MSG-072): ON by default even when the system asks for reduced motion; off skips it; "system"
// follows the computer; a bad stored value or broken storage falls back to ON; the choice is kept on this device.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function load({reduced=false,store={},broken=false}={}){
 const attrs={},ls=broken?{getItem(){throw new Error('x')},setItem(){throw new Error('x')}}:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)}};
 const ctx={console,localStorage:ls,matchMedia:()=>({matches:reduced}),addEventListener(){},
  document:{readyState:'complete',documentElement:{setAttribute:(k,v)=>{attrs[k]=v}},getElementById:()=>null,addEventListener(){}}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(readFileSync(new URL('../ui-packanim.js',import.meta.url),'utf8'),ctx);
 return {P:ctx.window.NexusPackAnim,attrs,store};
}
let t=load({reduced:true});
assert.equal(t.P.mode(),'on');assert.equal(t.P.skip(),false,'on by default even with reduced motion at the system');
assert.equal(t.attrs['data-pack-anim'],'on');
assert.equal(t.P.set('off'),true);assert.equal(t.P.skip(),true);assert.equal(t.attrs['data-pack-anim'],'off');assert.equal(t.store['dom-pack-anim'],'off');
t.P.set('system');assert.equal(t.P.skip(),true,'system + reduced = skip');
t=load({reduced:false});t.P.set('system');assert.equal(t.P.skip(),false,'system + normal = animate');
assert.equal(t.P.set('lixo'),false);assert.equal(t.P.mode(),'system','a bad value changes nothing');
t=load({store:{'dom-pack-anim':'lixo'},reduced:true});assert.equal(t.P.mode(),'on');assert.equal(t.P.skip(),false);
t=load({broken:true,reduced:true});assert.equal(t.P.mode(),'on');assert.equal(t.P.skip(),false);assert.equal(t.P.set('off'),false,'storage failure is reported, nothing thrown');
t=load({store:{'dom-pack-anim':'off'}});assert.equal(t.P.skip(),true,'the saved choice is read back');
console.log('pack-anim: ok');
