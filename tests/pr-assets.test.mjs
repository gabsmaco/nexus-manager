// pr-assets: only GitHub-hosted attachment images from Gemini/Muse reviews are planned; versions never overwritten.
import assert from 'node:assert/strict';
import {imageUrls,images,missionOf,plan,fileName} from '../tools/pr-assets.mjs';
const body=`## MUSE-REVIEW
![lobby](https://github.com/user-attachments/assets/abc-123)
<img width="300" src="https://private-user-images.githubusercontent.com/1/x.png?jwt=y">
![fora](https://example.com/a.png) ![http](http://github.com/user-attachments/assets/z)
![repo](https://github.com/gabsmaco/nexus-manager/blob/main/a.png)
![dup](https://github.com/user-attachments/assets/abc-123)`;
const u=imageUrls(body);
assert.deepEqual(u,['https://github.com/user-attachments/assets/abc-123','https://private-user-images.githubusercontent.com/1/x.png?jwt=y']);
const comments=[{id:10,body,created_at:'t'},{id:11,body:'## CHATGPT-REVIEW\n![a](https://github.com/user-attachments/assets/q)'},{id:12,body:'## GEMINI-REVIEW\n![g](https://github.com/user-attachments/assets/g1)'},{id:13,body:'![s](https://github.com/user-attachments/assets/s)'}];
const todo=plan(comments,{files:[]});
assert.deepEqual(todo.map(t=>t.agent+':'+t.comment),['MUSE:10','MUSE:10','GEMINI:12'],'only Gemini/Muse reviews');
assert.equal(plan(comments,{files:[{url:'https://github.com/user-attachments/assets/abc-123'}]}).length,2,'already downloaded is skipped');
assert.equal(fileName({id:10},0,'png'),'10-01.png');
assert.equal(images('![INSPIRACAO lobby](https://github.com/user-attachments/assets/i)')[0].category,'inspiracao');
assert.equal(images(body)[0].category,'definicao');
assert.equal(missionOf('## MUSE-REVIEW DOM-MARKETING-01 x'),'DOM-MARKETING-01');assert.equal(missionOf('nada'),'DOM-REDESIGN-01');
assert.equal(plan(comments,{files:[]})[0].mission,'DOM-REDESIGN-01');
console.log('pr-assets ok');
// capture-pack: one shot per feature, failures excluded
const {pick,featureOf,screenOf}=await import('../tools/capture-pack.mjs');
// the manifest names the screen visible at the end of the step (MUSE-REVIEW 7398528810), null for old reports
assert.equal(screenOf({steps:[{shot:'shots/0006-Complexo.png',screen:'Elenco'}]},'0006-Complexo.png'),'Elenco');
assert.equal(screenOf({steps:[{shot:'shots/0006-Complexo.png'}]},'0006-Complexo.png'),null);assert.equal(screenOf({},'x.png'),null);
assert.deepEqual(pick(['0002-B.png','0001-A.png','0003-A.png','0004-C-FALHA.png','arena-001.png','0005-D.png'],3),['0001-A.png','0002-B.png','0005-D.png']);
assert.equal(featureOf('0013-Draft_alternado.png'),'Draft_alternado');
console.log('capture-pack ok');
