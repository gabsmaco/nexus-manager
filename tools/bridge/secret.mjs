// Owner number at rest (CHATGPT-REVIEW 7366292989): Windows DPAPI, CurrentUser scope, through the built-in
// System.Security.Cryptography.ProtectedData. No home-made crypto, no key stored next to the ciphertext.
// The number never goes into arguments, environment, Git, logs or URLs: it travels only through stdin/stdout pipes
// of a short-lived PowerShell process and lives in memory. The file gets an ACL for the current user only.
// Limits: DPAPI does not protect against malware running as the same user, an administrator, or someone with the
// unlocked session; it is not anonymity and deleting the old plain file is not forensic erasure.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync,renameSync,rmSync} from 'node:fs';
import {normalizeE164} from './core.mjs';
const PS=['-NoProfile','-NonInteractive','-Command'];
const PROTECT="Add-Type -AssemblyName System.Security;$i=[Console]::In.ReadToEnd().Trim();$b=[Text.Encoding]::UTF8.GetBytes($i);[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b,[Text.Encoding]::UTF8.GetBytes('dom-bridge-owner'),'CurrentUser'))";
const UNPROTECT="Add-Type -AssemblyName System.Security;$i=[Console]::In.ReadToEnd().Trim();$b=[Convert]::FromBase64String($i);[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect($b,[Text.Encoding]::UTF8.GetBytes('dom-bridge-owner'),'CurrentUser'))";
const ps=(script,input)=>execFileSync('powershell',[...PS,script],{input,encoding:'utf8',timeout:20000,windowsHide:true,stdio:['pipe','pipe','ignore']}).trim();
export const supported=()=>process.platform==='win32';
export function restrictToUser(path){try{execFileSync('icacls',[path,'/inheritance:r','/grant:r',`${process.env.USERNAME}:(F)`],{stdio:'ignore',windowsHide:true});return true}catch{return false}}
export function saveOwner(file,raw){
 if(!supported())throw new Error('DPAPI só no Windows');const n=normalizeE164(raw);if(!n)throw new Error('número inválido (use o formato internacional)');
 const blob=ps(PROTECT,n);if(!blob||blob.includes(n.slice(1)))throw new Error('falha ao proteger');
 writeFileSync(file+'.tmp',JSON.stringify({v:1,scheme:'dpapi-currentuser',blob}));renameSync(file+'.tmp',file);restrictToUser(file);return true;
}
export function loadOwner(file){
 if(!supported()||!existsSync(file))return null;
 try{const d=JSON.parse(readFileSync(file,'utf8'));if(d.v!==1||d.scheme!=='dpapi-currentuser'||typeof d.blob!=='string')return null;return normalizeE164(ps(UNPROTECT,d.blob))}catch{return null}
}
// Migrates the old plain .cache/bridge.env (if any) into the protected file, then removes the plain file.
export function migratePlain(plainFile,file){
 if(!existsSync(plainFile))return 'sem arquivo antigo';const m=readFileSync(plainFile,'utf8').match(/^\s*OWNER\s*=\s*(.+)$/m);
 if(!m){rmSync(plainFile,{force:true});return 'arquivo antigo vazio removido'}
 saveOwner(file,m[1].trim());rmSync(plainFile,{force:true});return 'migrado (o arquivo antigo foi removido; não é apagamento forense)';
}
// Generic DPAPI secret (the channel's narrow GitHub token, CHATGPT-REVIEW 7367463740). Separate entropy label from the
// owner number; travels through stdin/stdout only; the file gets a user-only ACL. Never printed.
const P2=s=>s.replace(/'dom-bridge-owner'/g,"'dom-bridge-secret'");
export function saveSecret(file,value){
 if(!supported())throw new Error('DPAPI só no Windows');const v=String(value||'').trim();if(!/^[\x21-\x7e]{20,255}$/.test(v))throw new Error('valor inválido');
 const blob=ps(P2(PROTECT),v);if(!blob||blob.includes(v.slice(4,16)))throw new Error('falha ao proteger');
 writeFileSync(file+'.tmp',JSON.stringify({v:1,scheme:'dpapi-currentuser',blob}));renameSync(file+'.tmp',file);restrictToUser(file);return true;
}
export function loadSecret(file){
 if(!supported()||!existsSync(file))return null;
 try{const d=JSON.parse(readFileSync(file,'utf8'));if(d.v!==1||d.scheme!=='dpapi-currentuser'||typeof d.blob!=='string')return null;const v=ps(P2(UNPROTECT),d.blob);return /^[\x21-\x7e]{20,255}$/.test(v)?v:null}catch{return null}
}
