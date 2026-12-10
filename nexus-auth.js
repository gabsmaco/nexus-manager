/* NEXUS — sign-in with Google through Firebase Authentication (owner order 2026-12-09; design approved by the owner).
   Only active when the build carries window.NEXUS_LOGIN (login-config.js, written at publish time from the owner's local
   Firebase web config; the repository never carries it). Without it the game keeps the local nickname account.
   The SDK is loaded from Google's CDN only when login is on; Firestore only when a nickname is claimed. Analytics is not
   loaded. The browser keeps the session (Firebase default), so closing and reopening the page does not ask again.
   NEXUS_LOGIN.driver is a test seam: the browser tests pass a stand-in with the same methods. */
(function(){
 'use strict';
 const cfg=window.NEXUS_LOGIN;
 if(!cfg)return;
 const V='11.0.2',B='https://www.gstatic.com/firebasejs/'+V+'/';
 let fb=null,fs=null,cur=null,listeners=[],ready=null;
 const fail=(code,msg)=>Object.assign(new Error(msg||code),{code});
 async function sdk(){
  if(fb)return fb;
  try{const [app,auth]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js')]);
   const a=app.initializeApp(cfg.firebase);fb={A:auth,auth:auth.getAuth(a),app:a};return fb}
  catch(e){throw fail('sdk-unavailable','Não foi possível carregar o login.')}
 }
 async function store(){
  if(fs)return fs;const f=await sdk();
  try{const F=await import(B+'firebase-firestore.js');fs={F,db:F.getFirestore(f.app)};return fs}
  catch(e){throw fail('sdk-unavailable','Não foi possível carregar o login.')}
 }
 const pub=u=>u?{uid:u.uid,email:u.email||''}:null;
 const real={
  init(){return ready||(ready=sdk().then(f=>new Promise(ok=>{let first=true;f.A.onAuthStateChanged(f.auth,u=>{cur=pub(u);listeners.forEach(cb=>cb(cur));if(first){first=false;ok(cur)}})})))},
  async signIn(){const f=await sdk();const r=await f.A.signInWithPopup(f.auth,new f.A.GoogleAuthProvider());return pub(r.user)},
  async signOut(){const f=await sdk();await f.A.signOut(f.auth)},
  // nickname book: nicknames/{key} -> {uid,name}; users/{uid} -> {name,key}. Rules in firebase/firestore.rules.
  async nickname(uid){const {F,db}=await store();const d=await F.getDoc(F.doc(db,'users',uid));return d.exists()?{name:d.data().name,key:d.data().key,terms:d.data().terms||'',termsAt:d.data().termsAt||''}:null},
  // acceptance of the terms (version + date) lives on users/{uid}; merged so the nickname fields are untouched
  // never writes a profile that has no nickname yet: the rules require name+key on every write to users/{uid}, so a brand-new player's
  // acceptance travels inside claim() together with the nickname instead (a lone {terms,termsAt} would be PERMISSION_DENIED)
  async acceptTerms(uid,terms,at){const {F,db}=await store();const ref=F.doc(db,'users',uid);if(!(await F.getDoc(ref)).exists())return false;
   await F.setDoc(ref,{terms,termsAt:at},{merge:true});return true},
  // owner-only functions: admins/{uid} exists only for the owner's account (created in the Firebase console; rules allow reading one's own)
  async isAdmin(uid){const {F,db}=await store();const d=await F.getDoc(F.doc(db,'admins',uid));return d.exists()},
  // private diagnostics (ui-logs.js): logs/{uid__yyyymmdd__kind}; rules let a player write/read/delete only their own, the owner read all
  // takedown list (takedown.js): config/takedown, read by any signed-in player, written only by the owner's account (rules)
  // public doc: only kind/id/at (anyone, even without login, may read it); reasons and the audit trail live in config/takedown-private (owner only)
  async takedownGet(asOwner){const {F,db}=await store();const d=await F.getDoc(F.doc(db,'config','takedown'));const pub=d.exists()?d.data():{items:[]};
   if(asOwner)try{const p=await F.getDoc(F.doc(db,'config','takedown-private'));if(p.exists())return {items:Array.isArray(p.data().items)?p.data().items:pub.items,audit:p.data().audit||[]}}catch(e){/* not the owner: public list only */}
   return {items:pub.items||[],audit:[]}},
  async takedownSet(doc){const {F,db}=await store(),at=Date.now();
   await F.setDoc(F.doc(db,'config','takedown'),{items:(doc.items||[]).map(i=>({kind:i.kind,id:i.id,at:i.at||0})),updatedAt:at});
   await F.setDoc(F.doc(db,'config','takedown-private'),{items:doc.items||[],audit:doc.audit||[],updatedAt:at})},
  async logPut(id,data){const {F,db}=await store();await F.setDoc(F.doc(db,'logs',id),data)},
  async logDel(uid){const {F,db}=await store();const q=await F.getDocs(F.query(F.collection(db,'logs'),F.where('uid','==',uid)));
   for(let i=0;i<q.docs.length;i+=400){const b=F.writeBatch(db);q.docs.slice(i,i+400).forEach(d=>b.delete(d.ref));await b.commit()}return q.docs.length},
  // 30-day cleanup: the real one is tools/logs-cleanup.mjs (local, daily). This is a silent reserve: a player removes their own expired documents.
  async logPrune(uid){const {F,db}=await store();const q=await F.getDocs(F.query(F.collection(db,'logs'),F.where('uid','==',uid)));
   const old=q.docs.filter(d=>{const e=d.data().exp;return e&&typeof e.toMillis==='function'&&e.toMillis()<Date.now()});
   for(let i=0;i<old.length;i+=400){const b=F.writeBatch(db);old.slice(i,i+400).forEach(d=>b.delete(d.ref));await b.commit()}return old.length},
  async claim(uid,name,key,t){const {F,db}=await store();
   await F.runTransaction(db,async tx=>{
    const uref=F.doc(db,'users',uid),nref=F.doc(db,'nicknames',key);
    const u=await tx.get(uref),n=await tx.get(nref);
    if(n.exists()&&n.data().uid!==uid)throw fail('nick-taken','Esse apelido não está disponível.');
    const old=u.exists()?u.data().key:null;
    if(old&&old!==key)tx.delete(F.doc(db,'nicknames',old));
    // the acceptance is kept when the nickname changes (set() replaces the whole document)
    const prev=u.exists()?u.data():{},tt=t&&t.terms?t:prev,doc={name,key};
    if(tt.terms){doc.terms=tt.terms;doc.termsAt=tt.termsAt||''}
    tx.set(nref,{uid,name});tx.set(uref,doc);
   })},
  async deleteAccount(){const f=await sdk(),u=f.auth.currentUser;if(!u)throw fail('no-user');
   const {F,db}=await store();
   // 1) recent sign-in first (Google popup), so deleting the login cannot fail halfway. 2) Firestore data while still signed in:
   // the rules need request.auth, which is gone after the account is deleted. 3) the login itself, last.
   await f.A.reauthenticateWithPopup(u,new f.A.GoogleAuthProvider());
   const d=await F.getDoc(F.doc(db,'users',u.uid));
   await this.logDel(u.uid);
   if(d.exists())await F.deleteDoc(F.doc(db,'nicknames',d.data().key));
   await F.deleteDoc(F.doc(db,'users',u.uid));
   await f.A.deleteUser(u);
  },
  async idToken(){const f=await sdk();return f.auth.currentUser?f.auth.currentUser.getIdToken():null}
 };
 const D=cfg.driver||real;
 window.NexusAuth={
  enabled:true,
  init:()=>D.init(),user:()=>cur,
  onChange:cb=>{listeners.push(cb)},
  signIn:async()=>{const u=await D.signIn();cur=u;return u},
  signOut:async()=>{await D.signOut();cur=null},
  isAdmin:uid=>D.isAdmin?D.isAdmin(uid):Promise.resolve(false),
  takedownGet:o=>D.takedownGet?D.takedownGet(o):Promise.resolve({items:[],audit:[]}),takedownSet:doc=>D.takedownSet?D.takedownSet(doc):Promise.reject(new Error('indisponivel')),
  LOG_KINDS:['career-start','pack-open','ut-match','room-create','room-join','load','savefail','err0','err1','err2','err3','err4','err5','err6','err7'],
  logPut:(id,data)=>D.logPut?D.logPut(id,data):Promise.resolve(),logDel:uid=>D.logDel?D.logDel(uid):Promise.resolve(0),
  logPrune:uid=>D.logPrune?D.logPrune(uid):Promise.resolve(0),
  nickname:uid=>D.nickname(uid),claim:(uid,n,k,t)=>D.claim(uid,n,k,t),acceptTerms:(uid,t,at)=>D.acceptTerms?D.acceptTerms(uid,t,at):Promise.resolve(),
  deleteAccount:()=>D.deleteAccount(),idToken:()=>D.idToken?D.idToken():Promise.resolve(null),
  // user-facing text for the errors the sign-in and nickname calls can raise
  explain(e){const c=e&&e.code||'';
   if(c==='auth/popup-blocked')return 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.';
   if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return 'A janela do Google foi fechada. Toque em Entrar com Google para tentar de novo.';
   if(c==='auth/network-request-failed')return 'Sem conexão com a internet. Confira a rede e tente de novo.';
   if(c==='auth/unauthorized-domain')return 'Este endereço ainda não foi autorizado no login. Avise quem mantém o jogo.';
   if(c==='auth/requires-recent-login')return 'Por segurança, saia, entre de novo com o Google e repita.';
   if(c==='auth/too-many-requests')return 'Muitas tentativas. Espere um pouco e tente de novo.';
   if(c==='nick-taken')return 'Esse apelido não está disponível. Tente outro.';
   if(c==='permission-denied'||c==='failed-precondition'||c==='unavailable'||c==='sdk-unavailable')return 'Não foi possível verificar o apelido agora.';
   return 'Algo deu errado. Tente de novo.'}
 };
})();
