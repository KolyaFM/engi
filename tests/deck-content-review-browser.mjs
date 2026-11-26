import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

await mkdir('artifacts/deck-content-review',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.ENGI_BROWSER_PATH});
const context=await browser.newContext({viewport:{width:1440,height:960}});
const page=await context.newPage(),errors=[];
page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(30000);
async function settle(){
 await page.locator('.deck-property-sheet').evaluate(async e=>{await Promise.allSettled(e.getAnimations({subtree:true}).map(a=>a.finished));});
 await page.waitForTimeout(250);
}
await context.addInitScript(()=>{window.copied=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied.push(text)}});});
try{
 await page.goto(process.env.ENGI_TEST_URL??'http://127.0.0.1:5186/engi/');
 await page.locator('.feed-home').waitFor();
 await page.getByRole('button',{name:'Настройки',exact:true}).click();
 await page.getByRole('button',{name:'Импортировать пакет',exact:true}).click();
 await page.locator('input[type=file]').setInputFiles(process.env.ENGI_REVIEW_PACK??'artifacts/century12-world-history-v20-webp.engi');
 await page.getByRole('button',{name:'Импортировать',exact:true}).click();
 await page.getByRole('button',{name:'Колоды',exact:true}).click();
 // A second pack contributes facts to an entity shared with this deck.
 await page.evaluate(async()=>{
  const {db}=await import('/engi/src/db/engi-db.ts');
  const pack=(await db.installedPacks.toArray())[0],member=(await db.deckMembers.toArray()).find(m=>pack.deckIds.includes(m.deckId)),entity=await db.entities.get(member.entityId);
  await db.entities.put({id:'foreign-country',name:'Чужая страна',type:'country',aliases:[],externalIds:{}});
  await db.propertyDefinitions.put({id:'foreign-property',name:'Чужое государство правления',valueKind:'entity',cardinality:'one',learnable:true,subjectTypes:[entity.type]});
  await db.facts.put({id:'foreign-fact',entityId:entity.id,key:'foreign-property',valueKind:'entity',valueEntityId:'foreign-country',verification:'verified',source:{name:'Other pack'}});
 });
 await page.reload();await page.locator('.deck-properties-button').first().waitFor();
 await page.locator('.deck-properties-button').first().click();
 const choices=await page.getByRole('switch').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-checked')));
 await page.getByRole('button',{name:'Содержимое и вопросы →',exact:true}).click();
 await page.locator('.review-object').first().waitFor();
 assert(await page.locator('.review-object').count()>0);
 const expected=await page.evaluate(async()=>{const {db}=await import('/engi/src/db/engi-db.ts');return (await db.installedPacks.toArray())[0].entityIds.length;});
 assert.equal(await page.locator('.review-object').count(),expected);
 assert.equal(await page.locator('.review-object').filter({hasText:'Чужая страна'}).count(),0);
 const persisted=await page.evaluate(async()=>{const {db}=await import('/engi/src/db/engi-db.ts');return JSON.stringify([await db.entities.toArray(),await db.facts.toArray(),await db.learningState.toArray()]);});
 await page.getByRole('button',{name:'Раскрыть все',exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.review-object')].every(e=>e.open));
 await page.getByRole('button',{name:'Скопировать объект О1',exact:true}).click();
 assert((await page.evaluate(()=>window.copied[0])).includes('Объект ID:'));
 await page.getByRole('button',{name:'Свернуть',exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.review-object')].every(e=>!e.open));
 const firstName=await page.locator('.review-object summary strong').first().textContent();
 await page.getByRole('searchbox').fill(firstName);
 assert(await page.locator('.review-object').count()>0);
 await page.locator('.review-object summary').first().click();
 for(const width of [1440,393]){
  await page.setViewportSize({width,height:width===393?852:960});
  assert(await page.locator('.deck-property-sheet').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await settle();
  await page.screenshot({path:`artifacts/deck-content-review/objects-${width}.png`});
 }
 await page.getByRole('searchbox').fill('');
 await page.getByRole('button',{name:/^Вопросы /}).click();
 assert(await page.locator('.review-question').count()>0);
 assert.equal(await page.locator('.review-question').filter({hasText:'Чужое государство правления'}).count(),0);
 await page.getByRole('button',{name:/^Скопировать вопрос /}).first().click();
 assert((await page.evaluate(()=>window.copied.at(-1))).includes('Свойство ID:'));
 const questionType=(await page.locator('.review-question header small').first().textContent()).split(' · ')[0];
 await page.getByLabel('Тип объекта',{exact:true}).selectOption({label:questionType});
 assert(await page.locator('.review-question').count()>0);
 for(const width of [393,1440]){
  await page.setViewportSize({width,height:width===393?852:960});
  await settle();
  await page.screenshot({path:`artifacts/deck-content-review/questions-${width}.png`});
 }
 const after=await page.evaluate(async()=>{const {db}=await import('/engi/src/db/engi-db.ts');return JSON.stringify([await db.entities.toArray(),await db.facts.toArray(),await db.learningState.toArray()]);});
 assert.equal(persisted,after);
 await page.getByRole('button',{name:'← Настройки колоды',exact:true}).click();
 assert.deepEqual(await page.getByRole('switch').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-checked'))),choices);
 await page.getByRole('button',{name:'Содержимое и вопросы →',exact:true}).click();
 await page.getByRole('button',{name:'Закрыть выбор свойств',exact:true}).focus();await page.keyboard.press('Shift+Tab');
 assert(await page.evaluate(()=>document.activeElement.getClientRects().length>0&&document.querySelector('.deck-property-sheet').contains(document.activeElement)));
 await page.getByRole('searchbox').focus();await page.keyboard.press('Shift+Tab');
 assert(await page.evaluate(()=>document.querySelector('.deck-property-sheet').contains(document.activeElement)));
 await page.keyboard.press('Escape');await page.locator('.deck-property-sheet').waitFor({state:'detached'});
 assert.deepEqual(errors,[]);console.log('Deck review browser passed: real pack, search, filters, copy, expand/collapse, desktop/mobile, navigation, no writes.');
}finally{await browser.close();}
