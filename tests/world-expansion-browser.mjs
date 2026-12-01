import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const specs=JSON.parse(await readFile('examples/century-world-expansion/events.json','utf8')).events;
const centuries=(process.env.ENGI_WORLD_CENTURIES??'12,13,14,15,16,17,18,19').split(',').map(Number);assert(centuries.every(c=>c>=12&&c<=19));
const engine=process.env.ENGI_BROWSER_ENGINE==='webkit'?webkit:chromium,out='artifacts/world-expansion-browser-'+engine.name();
const browser=await engine.launch({headless:true}),page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true});
page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',error=>errors.push(error.message));await mkdir(out,{recursive:true});
try{
 await page.goto(process.env.ENGI_TEST_URL??'http://127.0.0.1:5186/engi/');await page.locator('.feed-home').waitFor();
 const inventory=[];
 for(const century of centuries){
  const path=century===12?'artifacts/century12-world-history-v21-webp.engi':`artifacts/century${century}-europe-v2.engi`,bytes=(await readFile(path)).toString('base64');
  const result=await page.evaluate(async({century,bytes,specs})=>{
   const {db}=await import('/engi/src/db/engi-db.ts'),{getBundle,learningRow}=await import('/engi/src/db/repositories.ts');
   const {prepareDeclarativePack,planDeclarativeImport,commitDeclarativeImport}=await import('/engi/src/services/declarative-pack.ts');
   const {canonicalTargets}=await import('/engi/src/lib/engi/questions/recipe-factory.ts'),{triagedMemory}=await import('/engi/src/lib/engi/learning/bootstrap.ts');
   const blob=new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))]);let p=await prepareDeclarativePack(blob,db),decisions=p.decisions;
   if(century===19){
    const added=new Set(specs.filter(e=>e.centuries.includes(19)).map(e=>e.name));p.pkg.entities=p.pkg.entities.filter(e=>!added.has(e.name));p.pkg.deck.members=p.pkg.deck.members.filter(e=>!added.has(e.name));
    const old=planDeclarativeImport(p);if(old.issues.length)throw Error(JSON.stringify(old.issues));await commitDeclarativeImport(p,p.decisions,db);
    const before=await getBundle(db),known=learningRow(triagedMemory(canonicalTargets(before,old.deckId)[0],'green','existing',0));await db.learningState.put(known);
    const oldGoals=canonicalTargets(before,old.deckId).map(i=>i.targetId);p=await prepareDeclarativePack(blob,db);decisions={...p.decisions,deck:old.deckId};const next=planDeclarativeImport(p,decisions);if(next.issues.length)throw Error(JSON.stringify(next.issues));await commitDeclarativeImport(p,decisions,db);
    if(JSON.stringify(await db.learningState.get(known.id))!==JSON.stringify(known))throw Error('Update changed a known learning record');const after=new Set(canonicalTargets(await getBundle(db),old.deckId).map(i=>i.targetId));if(oldGoals.some(id=>!after.has(id)))throw Error('Update replaced an old goal');
    (window.worldDecks??=[]).push({century,deckId:old.deckId});return {century,members:next.memberEntityIds.length,upgrade:true,preservedGoals:oldGoals.length};
   }
   const plan=planDeclarativeImport(p,decisions);if(plan.issues.length)throw Error(JSON.stringify(plan.issues));await commitDeclarativeImport(p,decisions,db);(window.worldDecks??=[]).push({century,deckId:plan.deckId});return {century,members:plan.memberEntityIds.length};
  },{century,bytes,specs});inventory.push(result);console.log('Imported century',century,result.members);
 }
 console.log('Imported requested archives and preserved existing XIX goals:',JSON.stringify(inventory));
 const kinds=await page.evaluate(async specs=>{
  const {db}=await import('/engi/src/db/engi-db.ts'),{getBundle,learningRow}=await import('/engi/src/db/repositories.ts'),b=await getBundle(db);
  const {canonicalTargets}=await import('/engi/src/lib/engi/questions/recipe-factory.ts'),{triagedMemory}=await import('/engi/src/lib/engi/learning/bootstrap.ts');
  const {composeUnit,compositionContext}=await import('/engi/src/lib/engi/session/composer.ts'),{compileTaskContract}=await import('/engi/src/lib/engi/study-core/compiler.ts');
  const names=new Set(specs.map(e=>e.name)),entityIds=new Set(b.entities.filter(e=>names.has(e.name)).map(e=>e.id)),decks=window.worldDecks;
  const targets=[...new Map(decks.flatMap(({deckId})=>canonicalTargets(b,deckId)).filter(i=>entityIds.has(i.entityId)).map(i=>[i.targetId,i])).values()],enabled=targets.map(i=>triagedMemory(i,'red','world-browser',0));await db.learningState.bulkPut(enabled.map(learningRow));
  const {emptyLifecycle,admitAcquisition}=await import('/engi/src/lib/engi/study-core/acquisition.ts'),{buildGoalCatalog}=await import('/engi/src/services/goal-catalog.ts');const catalog=buildGoalCatalog(b,enabled);let ledger=emptyLifecycle();for(const id of entityIds)ledger=admitAcquisition(ledger,id,catalog.filter(c=>c.entityIds.includes(id)).map(c=>c.goal),new Date(Date.now()-600000),'migration');await db.appMeta.put({key:'studyCore:learningLifecycle',value:ledger});await db.appMeta.put({key:'introducedEntities',value:[...entityIds]});
  const {createTrainerService}=await import('/engi/src/services/trainer-service.ts'),svc=createTrainerService(db),base=await svc.startGoalFeed('all','mixed','daily',{endless:true,deckIds:decks.map(d=>d.deckId),presentationWidth:393}),context=compositionContext(b);
  const tasks={},proposals=new Map();
  for(const {century,deckId}of decks){const selected=new Set(specs.filter(e=>e.centuries.includes(century)).map(e=>e.name)),items=canonicalTargets(b,deckId).filter(i=>selected.has(i.name));const ready=[];for(const i of items){const memory=enabled.find(m=>m.id===i.targetId),q=composeUnit(b,memory,deckId,'choice',[],context)??composeUnit(b,memory,deckId,'recall_reveal',[],context);if(!q)throw Error('No task: '+i.name);ready.push({recipe:q.recipe,items:q.items,goals:compileTaskContract(b,q).primaryGoals});if(!tasks['choice-'+century]&&!i.dateEdge&&b.facts.find(f=>f.id===i.factId)?.datePrecision==='year'&&q.recipe.format==='choice')tasks['choice-'+century]=q;if(i.name==='Основание Виджаянагара'&&b.properties.find(p=>p.id===q.recipe.answerKey)?.name==='Историческое значение')tasks.meaning=q;}proposals.set(century,ready);}
  const {buildLearningChronology}=await import('/engi/src/services/learning-chronology.ts'),{buildIntervalGroup}=await import('/engi/src/services/interval-group-composition.ts'),{buildEndpointTask}=await import('/engi/src/services/interval-composition.ts');
  if(proposals.has(16)){const dated=proposals.get(16).filter(p=>!p.items[0].dateEdge&&b.facts.find(f=>f.id===p.items[0].factId)?.datePrecision==='year');tasks.sort=buildLearningChronology(b,dated,[],[],0);tasks.conveyor=buildLearningChronology(b,dated,[],[tasks.sort],0);}
  if(proposals.has(14))tasks.bands=buildIntervalGroup(b,proposals.get(14),[],393);
  if(proposals.has(19)){const range=proposals.get(19).find(p=>!p.items[0].dateEdge&&b.facts.find(f=>f.id===p.items[0].factId)?.datePrecision==='range');tasks.endpoint=buildEndpointTask(b,{id:crypto.randomUUID(),...range,options:[]},undefined,[]);}
  for(const [name,q]of Object.entries(tasks))if(!q)throw Error('Missing task '+name);const expected=decks.length+(proposals.has(14)?2:0)+(proposals.has(16)?2:0)+(proposals.has(19)?1:0);if(Object.keys(tasks).length!==expected)throw Error('Missing world format');
  const R=await import('/engi/node_modules/.vite/deps/react.js'),C=await import('/engi/node_modules/.vite/deps/react-dom_client.js'),React=R.default??R,{createRoot}=C.default??C,{StudyFeed}=await import('/engi/src/components/study/StudyFeed.tsx');document.querySelector('#root').style.display='none';const host=document.createElement('div');document.body.append(host);const root=createRoot(host),{prepareStudyTask}=await import('/engi/src/services/study-core-bridge.ts');
  window.worldMount=async(kind,width)=>{const task=structuredClone(tasks[kind]);task.id=crypto.randomUUID();task.learningLifecycle=1;task.memoryModel='goals';task.studyContract=undefined;task.studyContractIssue=undefined;await prepareStudyTask(db,b,task);if(task.studyContractIssue)throw Error(task.studyContractIssue);const session={...base,id:crypto.randomUUID(),tasks:[task],currentPosition:0,intro:undefined,interaction:undefined,presentationWidth:width};await db.activeSessions.put(session);window.worldTask=task;root.render(React.createElement(StudyFeed,{key:session.id,initial:session,onExit:()=>{}}));return task;};return Object.keys(tasks);
 },specs);
 for(const width of [393,1440])for(const kind of kinds){
  await page.setViewportSize({width,height:width===393?852:960});const task=await page.evaluate(({kind,width})=>window.worldMount(kind,width),{kind,width});await page.locator(`.study-feed.state-ready .feed-current[data-task-id="${task.id}"]`).waitFor();await page.waitForTimeout(350);assert(await page.locator('.study-feed').evaluate(e=>e.scrollWidth<=e.clientWidth+2),kind+' overflow');if(kind==='meaning')assert(!(await page.locator('.study-feed').innerText()).includes('1336'));await page.screenshot({path:`${out}/${kind}-${width}.png`});if(width===1440)continue;
  if(kind.startsWith('choice-')||kind==='endpoint'||kind==='meaning'&&task.studyContract.response.kind==='choice'){
   const expected=task.studyContract.response.expected;await page.locator('.feed-option').nth(task.options.findIndex(o=>o.id===expected)).click();await page.locator('.study-feed .sr-only[role="status"]').filter({hasText:'Верно'}).waitFor();
  }else if(kind==='meaning'){
   assert(!(await page.locator('.study-feed').innerText()).includes('1336'));await page.getByRole('button',{name:'Показать сейчас',exact:true}).click();await page.locator('.revealed-answer').waitFor();const card=page.locator('.recall-swipe.is-swipe-ready');await card.waitFor();const box=await card.boundingBox();assert(box);const y=Math.min(box.y+box.height*.45,700);await page.mouse.move(box.x+box.width*.2,y);await page.mouse.down();await page.mouse.move(box.x+box.width*.85,y,{steps:12});await page.mouse.up();
  }else if(kind==='sort'){
   const expected=task.studyContract.response.expected;for(let slot=0;slot<expected.length;slot++){const id=expected[slot];let current=await page.locator('.sort-row').evaluateAll((rows,id)=>rows.findIndex(r=>r.dataset.item===id),id);while(current>slot){const next=current-1;await page.locator(`[data-item="${id}"]`).press('ArrowUp');await page.waitForFunction(({id,next})=>[...document.querySelectorAll('.sort-row')].findIndex(r=>r.getAttribute('data-item')===id)===next,{id,next});current=next;}}assert.deepEqual(await page.locator('.sort-row').evaluateAll(rows=>rows.map(r=>r.dataset.item)),expected);await page.getByRole('button',{name:'Проверить',exact:true}).click();await page.locator('.sort-year').first().waitFor();
  }else if(kind==='bands'){
   for(const item of task.items){await page.getByRole('button',{name:item.name+' — '+item.interval.propertyLabel,exact:true}).click();await page.getByRole('button',{name:'Посмотреть: '+item.name+' — '+item.interval.propertyLabel,exact:true}).waitFor();}await page.getByRole('button',{name:'Продолжить',exact:true}).waitFor();
  }else if(kind==='conveyor'){
   for(const item of task.items){await page.waitForFunction(id=>document.querySelector('.conveyor-object')?.getAttribute('data-conveyor-id')===id&&![...document.querySelectorAll('.conveyor-category')].some(b=>b.disabled),item.entityId);await page.locator('.conveyor-category').nth(task.options.findIndex(o=>o.id===item.answerId)).click();if(item!==task.items.at(-1))await page.waitForFunction(id=>document.querySelector('.conveyor-object')?.getAttribute('data-conveyor-id')!==id,item.entityId);}
  }
  await page.waitForFunction(async id=>{const {db}=await import('/engi/src/db/engi-db.ts');return !!await db.reviewEvents.get(id);},task.id);console.log('Passed new world interaction:',kind);
 }
 assert.deepEqual(errors,[]);console.log('PASS '+engine.name()+': centuries '+centuries.join(',')+', '+kinds.length+' new-world tasks on mobile/desktop.');
}catch(error){await page.screenshot({path:out+'/failure.png'}).catch(()=>{});await writeFile(out+'/failure.json',JSON.stringify({error:String(error),errors,text:await page.locator('body').innerText().catch(()=>''),task:await page.evaluate(()=>window.worldTask).catch(()=>undefined)},null,2));throw error;}finally{await browser.close();}
