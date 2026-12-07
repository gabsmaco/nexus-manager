// Rooms database backup catalogue (queue backup-externo; DBA reviews 7388339101, 7388390662, 7444065409 P1.3).
// The multiplayer server's SQLite file is the authoritative data of the BETA (accounts, cards, rooms, invites, suggestions).
//   node tools/rooms-backup.mjs full    [--db <file>] [--dir <dir>] [--keep 7]   verified FULL copy, catalogued
//   node tools/rooms-backup.mjs export  [--db <file>] [--dir <dir>]              logical JSON export (no secrets)
//   node tools/rooms-backup.mjs drill   [--dir <dir>]                            restore the newest good copy in isolation, measure RTO
//   node tools/rooms-backup.mjs list    [--dir <dir>]
// Rules:
// - every copy is checked in isolation (integrity_check, foreign_key_check, schema) before it enters the catalogue;
// - it lands in a temporary folder and is renamed in one step (atomic promotion: a half-written copy is never listed);
// - the manifest carries id, parent (previous good copy), build (git commit), schema, SHA-256, size, row counts;
// - retention keeps the newest --keep copies and NEVER deletes the newest good one; it only deletes inside --dir;
// - the logical export leaves out session tokens and invite/pass hashes (it is meant to be readable and portable).
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync,rmSync,readdirSync,copyFileSync,mkdtempSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {openStore,verifiedBackup,SCHEMA} from '../server/rooms-server.mjs';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
export const defaults={db:join(ROOT,'.cache','rooms-lab.sqlite'),dir:join(ROOT,'.cache','rooms-backups')};
const build=()=>{try{return execFileSync('git',['rev-parse','--short','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim()}catch{return null}};
const catPath=dir=>join(dir,'catalog.json');
export function catalog(dir){try{return JSON.parse(readFileSync(catPath(dir),'utf8'))}catch{return {schema:1,copies:[]}}}
const saveCat=(dir,c)=>{const t=catPath(dir)+'.tmp';writeFileSync(t,JSON.stringify(c,null,1));renameSync(t,catPath(dir))};
export const lastGood=c=>[...c.copies].reverse().find(x=>x.ok)||null;
const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\..+/,'');

export function full({db=defaults.db,dir=defaults.dir,keep=7,now=new Date(),buildId=build()}={}){
 if(!existsSync(db))throw new Error('banco inexistente: '+db);
 mkdirSync(dir,{recursive:true});const c=catalog(dir),parent=lastGood(c)?.id||null,id='full-'+stamp(now);
 if(c.copies.some(x=>x.id===id))throw new Error('cópia já existe: '+id);
 const tmp=join(dir,'.tmp-'+id);rmSync(tmp,{recursive:true,force:true});mkdirSync(tmp);
 const store=openStore(db);let m;try{m=verifiedBackup(store,join(tmp,'salas.sqlite'))}finally{store.close()}
 const man={...m,id,parent,build:buildId,kind:'full',file:'salas.sqlite'};writeFileSync(join(tmp,'salas.sqlite.manifest.json'),JSON.stringify(man,null,1));
 if(!man.ok){rmSync(tmp,{recursive:true,force:true});throw new Error('cópia reprovada na verificação: '+JSON.stringify({integrity:man.integrity,fk:man.foreignKeyErrors,schema:man.schema}))}
 renameSync(tmp,join(dir,id));// atomic promotion: listed only after the folder is complete
 c.copies.push({id,parent,at:man.at,build:buildId,schema:man.schema,sha256:man.sha256,size:man.size,rows:man.rows,ok:true});
 const good=lastGood(c),excess=c.copies.length-keep;
 if(excess>0){const drop=c.copies.slice(0,excess).filter(x=>x.id!==good.id);
  for(const x of drop){rmSync(join(dir,x.id),{recursive:true,force:true})}c.copies=c.copies.filter(x=>!drop.includes(x))}
 saveCat(dir,c);return man}

const SECRET_COLS=new Set(['token','token_hash','pass','pin','hash','code_hash','secret']);
// private conversations never leave in a logical export; the match secret is a ROW of meta (k='secret'), so a column filter is not enough
const PRIVATE_TABLES=new Set(['sessions','chat','chat_sent','chat_read']);
export function exportLogical({db=defaults.db,dir=defaults.dir,now=new Date()}={}){
 const d=new DatabaseSync(db,{readOnly:true});
 try{const tables=d.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r=>r.name).filter(n=>!PRIVATE_TABLES.has(n));
  const out={kind:'export',schema:Number(d.prepare("SELECT v FROM meta WHERE k='schema'").get()?.v),at:now.toISOString(),build:build(),tables:{}};
  for(const t of tables){out.tables[t]=d.prepare('SELECT * FROM '+t).all().filter(r=>!(t==='meta'&&r.k==='secret')).map(r=>Object.fromEntries(Object.entries(r).filter(([k])=>!SECRET_COLS.has(k))))}
  mkdirSync(dir,{recursive:true});const f=join(dir,'export-'+stamp(now)+'.json'),t=f+'.tmp';writeFileSync(t,JSON.stringify(out));renameSync(t,f);return {file:f,tables:Object.fromEntries(tables.map(t=>[t,out.tables[t].length]))}}
 finally{d.close()}}

export function drill({dir=defaults.dir}={}){
 const c=catalog(dir),g=lastGood(c);if(!g)throw new Error('nenhuma cópia boa no catálogo');
 const t0=process.hrtime.bigint(),iso=mkdtempSync(join(tmpdir(),'nexus-restore-')),f=join(iso,'salas.sqlite');
 try{copyFileSync(join(dir,g.id,'salas.sqlite'),f);const s=openStore(f);
  try{const integrity=s.prepare('PRAGMA integrity_check').get();const rows=Object.fromEntries(Object.keys(g.rows).map(t=>[t,s.prepare('SELECT COUNT(*) n FROM '+t).get().n]));
   const rtoMs=Number(process.hrtime.bigint()-t0)/1e6,ok=Object.values(integrity)[0]==='ok'&&JSON.stringify(rows)===JSON.stringify(g.rows);
   return {id:g.id,ok,rtoMs:Math.round(rtoMs),rows}}
  finally{s.close()}}
 finally{rmSync(iso,{recursive:true,force:true})}}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const a=process.argv.slice(2),cmd=a[0],arg=(k,d)=>{const i=a.indexOf(k);return i>0?a[i+1]:d};
 const db=arg('--db',defaults.db),dir=arg('--dir',defaults.dir),keep=Number(arg('--keep',7))||7;
 try{const r=cmd==='full'?full({db,dir,keep}):cmd==='export'?exportLogical({db,dir}):cmd==='drill'?drill({dir}):cmd==='list'?catalog(dir):null;
  if(!r){console.log('Uso: node tools/rooms-backup.mjs full|export|drill|list [--db f] [--dir d] [--keep n]');process.exitCode=2}else console.log(JSON.stringify(r,null,1))}
 catch(e){console.error('rooms-backup: '+e.message);process.exitCode=1}}
