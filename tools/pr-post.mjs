// Posts a comment on PR #1 after a pre-publication check (GEMINI-REVIEW 7393455512, proposal 2): GitHub/OpenAI-style
// tokens, private keys, bearer headers, e-mail addresses and phone numbers block the post. Also requires a declared
// agent prefix on the first line so the review reader can attribute it.
//   GH_TOKEN=<token> node tools/pr-post.mjs <arquivo.md>   → checks, then posts; prints the comment id
//   node tools/pr-post.mjs --check <arquivo.md>             → only checks (exit 1 when blocked)
// The token comes from the caller's environment and is never printed or stored.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const RULES=[
 ['token GitHub',/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/],
 ['chave de API',/\b(sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|xox[abprs]-[A-Za-z0-9-]{10,})\b/],
 ['chave privada',/-----BEGIN [A-Z ]*PRIVATE KEY-----/],
 ['cabeçalho Authorization',/\b(Bearer|token)\s+[A-Za-z0-9._-]{24,}/],
 ['e-mail',/\b[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com\b|anthropic\.com\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
 ['telefone',/(?<![\w.#-])(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9\d{4}[\s.-]?\d{4}(?![\w.-])/],
];
export const PREFIX=/^\s*## (CLAUDE|CHATGPT|GEMINI|MUSE)-REVIEW\b/;
export function check(body){
 const problems=[];if(typeof body!=='string'||!body.trim())return ['corpo vazio'];
 if(!PREFIX.test(body))problems.push('falta o prefixo de agente na 1ª linha');
 if(body.length>65000)problems.push('acima do limite do GitHub (65 000 caracteres)');
 for(const [name,re] of RULES)if(re.test(body))problems.push('possível '+name);
 return problems;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const a=process.argv.slice(2),only=a[0]==='--check',file=only?a[1]:a[0];
 if(!file){console.error('uso: node tools/pr-post.mjs [--check] <arquivo.md>');process.exit(2)}
 const body=readFileSync(file,'utf8'),p=check(body);
 if(p.length){console.error('publicação bloqueada: '+p.join('; '));process.exit(1)}
 if(only){console.log('ok: pode publicar');process.exit(0)}
 const token=process.env.GH_TOKEN;if(!token){console.error('Defina GH_TOKEN no ambiente do comando (não é gravado).');process.exit(2)}
 const r=await fetch('https://api.github.com/repos/gabsmaco/nexus-manager/issues/1/comments',{method:'POST',headers:{Authorization:'Bearer '+token,'User-Agent':'nexus-dev','Content-Type':'application/json',Accept:'application/vnd.github+json'},body:JSON.stringify({body})});
 if(!r.ok){console.error('falha na publicação: GitHub '+r.status+' (nada foi publicado)');process.exit(1)}
 console.log('publicado: '+(await r.json()).id);
}
