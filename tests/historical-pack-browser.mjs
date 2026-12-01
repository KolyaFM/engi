import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const label=process.env.ENGI_HISTORY_LABEL??'XIII',slug=process.env.ENGI_HISTORY_SLUG??'century13';
const engine=process.env.ENGI_BROWSER_ENGINE==='webkit'?webkit:chromium,outputDir='artifacts/'+slug+'-browser-'+engine.name();
const cases=process.env.ENGI_BROWSER_FORMATS?.split(',')??['choice','image','multi','sort','bands','match','conveyor','selfcheck','recall','endpoint'];
const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.ENGI_BROWSER_PATH}:{})});
const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(engine===webkit?60000:20000);
await mkdir(outputDir,{recursive:true});
try{
 await page.goto(process.env.ENGI_TEST_URL??'http://127.0.0.1:5186/engi/');await page.locator('.feed-home').waitFor();
 const bytes=(await readFile(process.env.ENGI_HISTORY_PACK??process.env.ENGI_CENTURY13_PACK??'artifacts/century13-europe-v1.engi')).toString('base64');
 const inventory=await page.evaluate(async bytes=>{
  const {db}=await import('/engi/src/db/engi-db.ts');
  const {prepareDeclarativePack,commitDeclarativeImport,planDeclarativeImport}=await import('/engi/src/services/declarative-pack.ts');
  const p=await prepareDeclarativePack(new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))]),db),plan=planDeclarativeImport(p);if(plan.issues.length)throw Error(JSON.stringify(plan.issues));await commitDeclarativeImport(p,p.decisions,db);
  const {getBundle,learningRow}=await import('/engi/src/db/repositories.ts'),b=await getBundle(db);
  const {canonicalTargets}=await import('/engi/src/lib/engi/questions/recipe-factory.ts'),{triagedMemory}=await import('/engi/src/lib/engi/learning/bootstrap.ts');
  const {composeUnit,compositionContext}=await import('/engi/src/lib/engi/session/composer.ts'),{compileTaskContract}=await import('/engi/src/lib/engi/study-core/compiler.ts');
  const enabled=canonicalTargets(b,plan.deckId).map(i=>triagedMemory(i,'red','browser',0));await db.learningState.bulkPut(enabled.map(learningRow));
  const {emptyLifecycle,admitAcquisition}=await import('/engi/src/lib/engi/study-core/acquisition.ts'),{buildGoalCatalog}=await import('/engi/src/services/goal-catalog.ts');
  const catalog=buildGoalCatalog(b,enabled);let ledger=emptyLifecycle();for(const id of plan.memberEntityIds)ledger=admitAcquisition(ledger,id,catalog.filter(e=>e.entityIds.includes(id)).map(e=>e.goal),new Date(Date.now()-600000),'migration');
  await db.appMeta.put({key:'studyCore:learningLifecycle',value:ledger});await db.appMeta.put({key:'introducedEntities',value:plan.memberEntityIds});
  const {createTrainerService}=await import('/engi/src/services/trainer-service.ts'),svc=createTrainerService(db),base=await svc.startGoalFeed('all','mixed','daily',{endless:true,deckIds:[plan.deckId],presentationWidth:393});
  const context=compositionContext(b),targets=canonicalTargets(b,plan.deckId);
  function atomic(predicate){for(const i of targets){const choices=(context.targets.get(i.targetId)??[]).filter(({r})=>predicate(r,i));if(!choices.length)continue;const task=composeUnit(b,enabled.find(m=>m.id===i.targetId),plan.deckId,'mixed',[],{...context,targets:new Map([[i.targetId,choices]])});if(task)return task;}}
  const {goalProposalPool}=await import('/engi/src/services/goal-proposals.ts'),pool=goalProposalPool(b,enabled,plan.deckId,'mixed').proposals;
  const {buildLearningChronology}=await import('/engi/src/services/learning-chronology.ts'),{buildIntervalGroup}=await import('/engi/src/services/interval-group-composition.ts'),{buildEndpointTask}=await import('/engi/src/services/interval-composition.ts');
  const {groupCandidates}=await import('/engi/src/services/group-candidates.ts'),{goalCandidates}=await import('/engi/src/services/goal-candidates.ts'),{buildSelfCheck}=await import('/engi/src/services/self-check-composition.ts');
  const range=atomic((r,i)=>r.format==='choice'&&!i.dateEdge&&b.facts.find(f=>f.id===i.factId)?.datePrecision==='range');range.reason='context';
  const order=buildLearningChronology(b,pool,[],[],0);
  // Derived period starts support ordering, not before/after categorization.
  // A deck beginning with reigns must not make this fixture assume that a
  // second ordering proposal automatically becomes a conveyor.
  const dated=pool.filter(p=>!p.items[0]?.dateEdge&&b.facts.find(f=>f.id===p.items[0]?.factId)?.datePrecision==='year');
  const boundaryOrder=buildLearningChronology(b,dated,[],[],0),boundary=buildLearningChronology(b,dated,[],boundaryOrder?[boundaryOrder]:[],0);
  const author=b.properties.find(p=>p.name==='Авторы произведения').id;
  const book=b.entityTypes.find(t=>t.name==='Книга').id;
  const tasks={choice:atomic((r,i)=>r.format==='choice'&&!r.answerPresentation&&b.facts.find(f=>f.id===i.factId)?.datePrecision==='year'),image:atomic(r=>r.format==='choice'&&r.answerPresentation==='image'),multi:atomic(r=>r.format==='multi_choice'),recall:atomic(r=>r.format==='recall_reveal'),sort:order,bands:buildIntervalGroup(b,pool,[],320),endpoint:buildEndpointTask(b,range,undefined,[]),match:groupCandidates(b,goalCandidates(b,enabled,plan.deckId,'match').filter(t=>t.recipe.answerKey===author&&t.recipe.subjectType===book),new Set(),3)[0],conveyor:boundary,selfcheck:buildSelfCheck(b,pool)};
  for(const [kind,task]of Object.entries(tasks))if(!task)throw Error('No '+kind+' task');
  if(tasks.conveyor.presentation!=='conveyor')throw Error('No before/after conveyor');
  const R=await import('/engi/node_modules/.vite/deps/react.js'),C=await import('/engi/node_modules/.vite/deps/react-dom_client.js'),React=R.default??R,{createRoot}=C.default??C,{StudyFeed}=await import('/engi/src/components/study/StudyFeed.tsx');
  document.querySelector('#root').style.display='none';const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
  const {prepareStudyTask}=await import('/engi/src/services/study-core-bridge.ts');
  window.xiiiMount=async(kind,width=393)=>{const task=structuredClone(tasks[kind]);task.id=crypto.randomUUID();task.memoryModel='goals';task.learningLifecycle=1;task.studyContract=undefined;task.studyContractIssue=undefined;await prepareStudyTask(db,b,task);if(task.studyContractIssue)throw Error(task.studyContractIssue);const session={...base,id:crypto.randomUUID(),tasks:[task],intro:undefined,interaction:undefined,presentationWidth:width};await db.activeSessions.put(session);window.xiiiTask=task;window.xiiiSession=session;root.render(React.createElement(StudyFeed,{key:session.id,initial:session,onExit:()=>{}}));return task;};
  window.xiiiAnswer=async answer=>svc.answer({sessionId:window.xiiiSession.id,taskId:window.xiiiTask.id,answer});
  return {entities:b.entities.length,members:plan.memberEntityIds.length,images:b.media.length,formats:Object.keys(tasks)};
 },bytes);
 assert.equal(inventory.members,Number(process.env.ENGI_HISTORY_MEMBERS??96));assert.equal(inventory.images,Number(process.env.ENGI_HISTORY_IMAGES??29));console.log('Imported actual archive:',JSON.stringify(inventory));
 async function mount(kind,width=393){await page.setViewportSize({width,height:width===393?852:960});const task=await page.evaluate(({kind,width})=>window.xiiiMount(kind,width),{kind,width});await page.locator('.study-feed.state-ready').waitFor();await page.waitForTimeout(350);return task;}
 async function recorded(task){await page.waitForFunction(async id=>{const {db}=await import('/engi/src/db/engi-db.ts');return !!await db.reviewEvents.get(id);},task.id);}
 for(const width of [393,1440]){
  for(const kind of cases){
   const task=await mount(kind,width);
   assert(await page.locator('.study-feed').evaluate(e=>e.scrollWidth<=e.clientWidth+2),kind+' horizontal overflow');
   await page.screenshot({path:`${outputDir}/${kind}-${width}.png`});
   if(width===1440)continue;
   if(['choice','image','endpoint'].includes(kind)){
    const expected=task.studyContract.response.expected;
    await page.locator('.feed-option').nth(task.options.findIndex(o=>o.id===expected)).click();await recorded(task);
   }else if(kind==='multi'){
    for(const id of task.answerSet)await page.locator('.feed-option').nth(task.options.findIndex(o=>o.id===id)).click();await page.getByRole('button',{name:'Проверить',exact:true}).click();await recorded(task);
   }else if(kind==='bands'){
    for(const item of task.items){await page.getByRole('button',{name:item.name+' — '+item.interval.propertyLabel,exact:true}).click();await page.getByRole('button',{name:'Посмотреть: '+item.name+' — '+item.interval.propertyLabel,exact:true}).waitFor();}await page.getByRole('button',{name:'Продолжить',exact:true}).waitFor();await recorded(task);
   }else if(kind==='match'){
    for(const item of task.items){const left=page.locator(`[data-entity-id="${item.entityId}"]`);if(await left.isDisabled())continue;await left.click();await page.locator(`[data-answer-id="${item.answerId}"]`).click();await page.waitForTimeout(350);}await recorded(task);
   }else if(kind==='conveyor'){
    const first=task.items[0],wrong=task.options.findIndex(o=>o.id!==first.answerId);await page.locator('.conveyor-category').nth(wrong).click();await page.locator('.conveyor-object.wrong').waitFor();assert.equal(await page.locator('.conveyor-object').getAttribute('data-conveyor-id'),first.entityId);
    for(const item of task.items){
     // Wait for the actual queue handoff, rather than assuming a 350ms timer
     // has fired in a throttled headless WebKit process.
     await page.waitForFunction(id=>document.querySelector('.conveyor-object')?.getAttribute('data-conveyor-id')===id&&![...document.querySelectorAll('.conveyor-category')].some(b=>b.disabled),item.entityId);
     await page.locator('.conveyor-category').nth(task.options.findIndex(o=>o.id===item.answerId)).click();
     if(item!==task.items.at(-1))await page.waitForFunction(id=>document.querySelector('.conveyor-object')?.getAttribute('data-conveyor-id')!==id,item.entityId);
    }await recorded(task);
   }else if(kind==='recall'){
    await page.getByRole('button',{name:'Показать сейчас',exact:true}).click();await page.locator('.revealed-answer').waitFor();await page.getByRole('button',{name:'Вспомнил',exact:true}).click({force:true});await recorded(task);
   }else if(kind==='sort'){
    const expected=task.studyContract.response.expected;
    for(let slot=0;slot<expected.length;slot++){
     const id=expected[slot];let current=(await page.locator('.sort-row').evaluateAll(rows=>rows.map(r=>r.dataset.item))).indexOf(id);
     while(current>slot){const next=current-1;await page.locator(`[data-item="${id}"]`).press('ArrowUp');await page.waitForFunction(({id,next})=>[...document.querySelectorAll('.sort-row')].findIndex(row=>row.getAttribute('data-item')===id)===next,{id,next});current=next;}
    }
    assert.deepEqual(await page.locator('.sort-row').evaluateAll(rows=>rows.map(r=>r.dataset.item)),expected,'Every keyboard move must reach the rendered slot before checking');
    await page.getByRole('button',{name:'Проверить',exact:true}).click();await recorded(task);await page.locator('.sort-year').first().waitFor();assert((await page.locator('.sort-year').allTextContents()).every(Boolean));
   }else if(kind==='selfcheck'){
    const tiles=page.locator('.self-check-tile');assert(await tiles.count()>=3);await tiles.first().click();await page.waitForTimeout(250);await tiles.first().click();
   }
   console.log('Passed interaction:',kind);
  }
 }
 assert.deepEqual(errors,[]);console.log('PASS '+engine.name()+' '+label+' actual pack: '+cases.length+' task presentations, mobile interactions/persistence, desktop layout.');
}catch(error){
 await page.screenshot({path:outputDir+'/failure.png'}).catch(()=>{});
 const diagnostic=await page.evaluate(async()=>{const {db}=await import('/engi/src/db/engi-db.ts');return {text:document.body.innerText,task:window.xiiiTask,session:await db.activeSessions.get(window.xiiiSession?.id),events:(await db.reviewEvents.toArray()).slice(-3)};}).catch(()=>undefined);
 await writeFile(outputDir+'/failure.json',JSON.stringify({error:String(error),errors,diagnostic},null,2));throw error;
}finally{await browser.close();}
