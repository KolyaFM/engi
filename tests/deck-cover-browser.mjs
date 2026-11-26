import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';

const browser=await chromium.launch({headless:true,executablePath:process.env.ENGI_BROWSER_PATH});
try{
 const page=await browser.newPage({viewport:{width:393,height:852}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.ENGI_TEST_URL??'http://127.0.0.1:5186/engi/');
 await page.locator('.feed-home').waitFor();
 const bytes=await readFile('artifacts/usa-50-states-v4-cover-and-nicknames.engi');
 const result=await page.evaluate(async bytes=>{
  const {db}=await import('/engi/src/db/engi-db.ts');
  const {prepareDeclarativePack,planDeclarativeImport,commitDeclarativeImport}=await import('/engi/src/services/declarative-pack.ts');
  const prepared=await prepareDeclarativePack(new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))]),db);
  const plan=planDeclarativeImport(prepared);
  if(plan.issues.length)throw Error(JSON.stringify(plan.issues));
  await commitDeclarativeImport(prepared,prepared.decisions,db);
  const deck=await db.decks.get(plan.deckId);
  const {mediaStore,hashFromUrl}=await import('/engi/src/media/media-store.ts');
  return {cover:deck.cover,entities:await db.entities.count(),media:await db.media.count(),members:await db.deckMembers.count(),cached:await mediaStore.has(hashFromUrl(deck.cover.url))};
 },bytes.toString('base64'));
 assert.equal(result.entities,100);assert.equal(result.media,100);assert.equal(result.members,50);assert(result.cached);assert(result.cover.sourceUrl.includes('picryl.com'));
 await page.reload();
 const tile=page.getByRole('button',{name:'Учить колоду «50 штатов США»',exact:true});
 await tile.waitFor();
 assert((await tile.getAttribute('class')).includes('cover-cover'));
 await tile.locator('img').evaluate(img=>img.decode());
 assert.equal(await tile.locator('img').evaluate(img=>getComputedStyle(img).objectFit),'cover');
 await mkdir('artifacts/deck-covers',{recursive:true});
 for(const width of [393,1440]){
  await page.setViewportSize({width,height:width===393?852:960});
  await page.screenshot({path:`artifacts/deck-covers/states-${width}.png`});
 }
 assert.deepEqual(errors,[]);
 console.log('Cover browser passed: real states pack, 100 images/100 entities/50 members, cover cached and rendered at mobile/desktop sizes.');
}finally{await browser.close();}
