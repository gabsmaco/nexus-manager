// Durable, idempotent queue for the WhatsApp pilot (node:sqlite, built into Node; no dependency).
// States: pendente -> atribuido (lease with expiry) -> respondido -> entregue. Unique message id (duplicates ignored),
// atomic lease (one agent per item), bounded retries for delivery, retention of 30 days.
import {DatabaseSync} from 'node:sqlite';
export const LEASE_MS=10*60e3,MAX_TRIES=3,RETENTION_DAYS=30;
export function open(file){
 const db=new DatabaseSync(file);db.exec('PRAGMA journal_mode=WAL;PRAGMA busy_timeout=3000;');
 db.exec(`CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,text TEXT NOT NULL,at TEXT NOT NULL,dest TEXT NOT NULL DEFAULT 'any',
  state TEXT NOT NULL DEFAULT 'pendente' CHECK(state IN ('pendente','atribuido','respondido','entregue','falhou')),agent TEXT,lease_until INTEGER,
  answer TEXT,tries INTEGER NOT NULL DEFAULT 0,sent_id TEXT,updated INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS items_state ON items(state);
  CREATE TABLE IF NOT EXISTS sent(id TEXT PRIMARY KEY,at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS rejected(at INTEGER NOT NULL,reason TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS milestones(key TEXT PRIMARY KEY,text TEXT NOT NULL,at INTEGER NOT NULL,sent_at INTEGER,sent_id TEXT);
  CREATE TABLE IF NOT EXISTS receipts(sent_id TEXT PRIMARY KEY,status INTEGER NOT NULL DEFAULT 1,retries INTEGER NOT NULL DEFAULT 0,at INTEGER NOT NULL);`);
 return db;
}
export const enqueue=(db,m,now=Date.now())=>db.prepare('INSERT OR IGNORE INTO items(id,text,at,dest,updated) VALUES(?,?,?,?,?)').run(m.id,m.text,m.at,m.to||'any',now).changes===1;
export const reject=(db,reason,now=Date.now())=>db.prepare('INSERT INTO rejected(at,reason) VALUES(?,?)').run(now,String(reason).slice(0,80));
// Atomic lease: expired leases return to pendente first; then one UPDATE ... WHERE state='pendente' claims the item.
export function lease(db,id,agent,now=Date.now()){
 db.prepare("UPDATE items SET state='pendente',agent=NULL,lease_until=NULL WHERE state='atribuido' AND lease_until<?").run(now);
 return db.prepare("UPDATE items SET state='atribuido',agent=?,lease_until=?,updated=? WHERE id=? AND state='pendente'").run(agent,now+LEASE_MS,now,id).changes===1;
}
export function answer(db,id,agent,text,now=Date.now()){
 return db.prepare("UPDATE items SET state='respondido',answer=?,updated=? WHERE id=? AND state='atribuido' AND agent=? AND lease_until>=?").run(String(text).slice(0,1500),now,id,agent,now).changes===1;
}
export const outbox=db=>db.prepare("SELECT id,agent,answer,tries FROM items WHERE state='respondido' AND tries<? ORDER BY updated").all(MAX_TRIES);
export function delivered(db,id,sentId,now=Date.now()){db.prepare('INSERT OR IGNORE INTO sent(id,at) VALUES(?,?)').run(sentId,now);return db.prepare("UPDATE items SET state='entregue',sent_id=?,updated=? WHERE id=? AND state='respondido'").run(sentId,now,id).changes===1}
export function failedTry(db,id,now=Date.now()){db.prepare("UPDATE items SET tries=tries+1,updated=? WHERE id=?").run(now,id);db.prepare("UPDATE items SET state='falhou' WHERE id=? AND tries>=?").run(id,MAX_TRIES)}
export const sentIds=db=>new Set(db.prepare('SELECT id FROM sent').all().map(r=>r.id));
export const pending=db=>db.prepare("SELECT id,text,at,dest AS 'to',state FROM items WHERE state IN ('pendente','atribuido') ORDER BY at").all().map(r=>({...r}));
export function prune(db,now=Date.now()){const cut=now-RETENTION_DAYS*864e5;db.prepare("DELETE FROM items WHERE state IN ('entregue','falhou') AND updated<?").run(cut);db.prepare('DELETE FROM sent WHERE at<?').run(cut);db.prepare('DELETE FROM rejected WHERE at<?').run(cut)}
// Milestone notices (7380117667): separate from requests, persistent dedup by key (e.g. module+SHA), delivered later.
export const addMilestone=(db,key,text,now=Date.now())=>db.prepare('INSERT OR IGNORE INTO milestones(key,text,at) VALUES(?,?,?)').run(key,text,now).changes===1;
export const pendingMilestones=db=>db.prepare('SELECT key,text,at FROM milestones WHERE sent_at IS NULL ORDER BY at').all();
export const lastMilestoneAt=db=>db.prepare('SELECT MAX(sent_at) t FROM milestones').get()?.t||0;
export function milestonesSent(db,keys,sentId,now=Date.now()){const st=db.prepare('UPDATE milestones SET sent_at=?,sent_id=? WHERE key=? AND sent_at IS NULL');for(const k of keys)st.run(now,sentId,k);db.prepare('INSERT OR IGNORE INTO sent(id,at) VALUES(?,?)').run(sentId,now)}

export const counts=db=>Object.fromEntries(db.prepare('SELECT state,count(*) n FROM items GROUP BY state').all().map(r=>[r.state,r.n]));
export const markHandled=(db,id,now=Date.now())=>db.prepare('INSERT OR IGNORE INTO sent(id,at) VALUES(?,?)').run(id,now);
// cheap fingerprint of work waiting for the channel (new requests or answers); used to sync right after an enqueue
export const channelMark=db=>{const r=db.prepare("SELECT count(*) n,max(updated) u FROM items WHERE state IN ('pendente','atribuido','respondido')").get();return {pending:r.n,mark:r.n+':'+(r.u||0)}};
// Delivery states of OUR messages (7382353355): status only moves forward (1 aceito pelo socket, 2 servidor, 3 aparelho,
// 4 lida); 0 (erro) is recorded only before any confirmation. Retries count the phone's resend requests. No content stored.
export function receipt(db,sentId,status,now=Date.now()){if(!sentId||!Number.isInteger(status)||status<0||status>5)return false;
 db.prepare('INSERT OR IGNORE INTO receipts(sent_id,status,at) VALUES(?,1,?)').run(sentId,now);
 return db.prepare('UPDATE receipts SET status=?,at=? WHERE sent_id=? AND (status<? AND ?>0 OR ?=0 AND status<=1)').run(status,now,sentId,status,status,status).changes===1}
export const retryRequested=(db,sentId,now=Date.now())=>{db.prepare('INSERT OR IGNORE INTO receipts(sent_id,status,at) VALUES(?,1,?)').run(sentId,now);db.prepare('UPDATE receipts SET retries=retries+1,at=? WHERE sent_id=?').run(now,sentId)};
export const lastReceipt=db=>db.prepare('SELECT status,retries,at FROM receipts ORDER BY at DESC LIMIT 1').get()||null;
