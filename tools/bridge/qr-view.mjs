// Automatic QR opening (CHATGPT-REVIEW 7367688173). The isolated child only writes .cache/bridge-qr.png; the parent
// (authorised, not elevated) opens ONE fixed local page, .cache/bridge-qr.html, with the Windows default handler. The
// page reloads the image every 3 s, so an expired QR is replaced in the same window, and says "conectado" once the
// bridge removes the PNG. No path or command ever comes from a message; the QR never leaves the PC.
export const PAGE=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>DOM Bridge · QR local</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07130e;color:#d8efe3;font:16px system-ui}main{text-align:center}img{width:340px;height:340px;background:#fff;padding:12px;border-radius:12px}small{opacity:.7;display:block;margin-top:12px}</style>
<main><h1>DOM Bridge</h1><img id="q" alt="QR de pareamento"><p id="s">WhatsApp → Aparelhos conectados → Conectar um aparelho</p><small>QR só neste computador. Não fotografe para terceiros nem envie a ninguém.</small></main>
<script>const q=document.getElementById('q'),s=document.getElementById('s');let ok=false;
const msg=s.textContent;q.onload=()=>{ok=true;q.style.visibility='visible';s.textContent=msg};q.onerror=()=>{if(ok){q.style.visibility='hidden';s.textContent='QR expirado ou removido. Se já conectou ou encerrou, feche esta janela; senão, aguarde o novo QR.'}};
const r=()=>{q.src='bridge-qr.png?t='+Date.now()};r();setInterval(r,3000);</script></html>`;
// Decides, on each poll, whether to open the page: once per run, when the QR first appears. All effects injected.
export function createQrOpener({exists,writePage,open,log=()=>{},remove=()=>{}}){
 let opened=false,failed=false;
 return {
  tick(){if(opened||failed||!exists())return false;try{writePage(PAGE);open();opened=true;log('QR aberto na tela (página local .cache/bridge-qr.html)');return true}
   catch{failed=true;log('não consegui abrir o QR: abra .cache/bridge-qr.png manualmente');return false}},
  cleanup(){try{remove()}catch{}},
  get opened(){return opened}};
}
