// Dudu's kit (Bloco A, MSG-102/113): a player photo is drawn through the shared avatar() (club kit over the photo), never as a bare <img src=photo> in a screen.
// The exceptions are explicit, each with the reason; a new bare portrait fails here.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
const EXC={
 'app.js':'avatar() itself',
 'ui-draft-phase.js':'fallback branch of photo(): only when avatar() is not defined',
 'dom-arena.js':'da-ph: 20 px HUD thumbnail, too small for a kit and redrawn every frame',
 'premium.js':'premiumCard: legacy hub, replaced by ui-home (views.home); not reachable in the current flow',
};
const files=readdirSync('.').filter(f=>/\.js$/.test(f)&&!/^(build|live-demo)/.test(f)&&!/-data\.js$|^real-|^data\.js$/.test(f));
const re=/<img[^>]*src="\$\{h\(([^)]*photo[^)]*|ph)\)\}"/g,found={};
for(const f of files){const t=readFileSync(f,'utf8');const m=t.match(re);if(m)found[f]=m.length}
for(const f of Object.keys(found))assert.ok(EXC[f],f+': retrato de jogador solto ('+found[f]+') fora do avatar(); use avatar(p) ou declare a exceção com o motivo');
for(const f of Object.keys(EXC))assert.ok(found[f],f+': a exceção não existe mais, remova-a da lista');
console.log('portrait-helper: ok ('+Object.keys(found).length+' exceções declaradas, '+files.length+' arquivos)');
