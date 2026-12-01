import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseV3} from '../src/lib/engi/import/schema-v3';
import {buildImportPlan} from '../src/lib/engi/import/semantic-merge';
import {emptyBundle} from '../src/db/repositories';
import {canonicalTargets,recipes,eligible} from '../src/lib/engi/questions/recipe-factory';
import {composeUnit} from '../src/lib/engi/session/composer';
import {triagedMemory} from '../src/lib/engi/learning/bootstrap';
import {compileTaskContract} from '../src/lib/engi/study-core/compiler';
import {buildLearningChronology} from '../src/services/learning-chronology';
import {buildIntervalGroup} from '../src/services/interval-group-composition';
import {buildEndpointTask} from '../src/services/interval-composition';

test('XIII Europe pack has sourced varied content, genuine images, period starts and full reigns',()=>{
 const pkg=parseV3(JSON.parse(readFileSync(new URL('../examples/century13-europe/bundle.json',import.meta.url),'utf8')));
 assert(pkg.deck);assert(pkg.deck.members.length>=85&&pkg.deck.members.length<=110);
 const plan=buildImportPlan(pkg,emptyBundle(),{},'century13');assert.deepEqual(plan.issues,[]);
 for(const e of pkg.entities){
  assert(e.description&&e.description.length>=35,e.name+' description');
  for(const f of e.facts){assert(f.source?.url||f.sources?.length,e.name+' '+f.property+' source');assert.equal(f.verification,'verified');}
  for(const image of e.images){assert(image.file.endsWith('.webp'));assert(image.sourceUrl&&image.license);if(e.type==='Человек'||e.type==='Событие')assert.equal(image.recognition,false);}
 }
 for(const name of ['Период события','Период правления']){
  const p=pkg.properties.find(p=>p.name===name);assert(p?.learning?.periodStart);assert.equal(p.learning.rangeBands,'on');assert.equal(p.learning.timeline,'off');assert.notEqual(p.learning.match,'off');
 }
 const edward=pkg.entities.find(e=>e.name==='Эдуард I')!;
 assert.deepEqual(edward.facts.find(f=>f.property==='Период правления')?.value,{start:1272,end:1307});
 for(const [name,property]of [['Фридрих II','Императорская власть'],['Александр Невский','Великое княжение Владимирское'],['Фердинанд III','Правление в Кастилии']])assert(pkg.entities.find(e=>e.name===name)!.facts.some(f=>f.property===property));
 for(const name of ['Фридрих II','Михаил VIII Палеолог','Рудольф I Габсбург','Александр Невский'])assert.equal(pkg.entities.find(e=>e.name===name)!.facts.find(f=>f.property==='Государство правления')?.learnable,false,'A generic country quiz must not reject another legitimate crown/principality');
 assert(pkg.entities.some(e=>e.name==='Сент-Шапель'&&e.images.some(i=>i.recognition)));
 assert(pkg.entities.some(e=>e.name==='«Маэста Санта-Тринита»'&&e.images.some(i=>i.recognition)));
 const rose=pkg.entities.find(e=>e.name==='«Роман о Розе»')!;
 assert.equal(rose.facts.filter(f=>f.property==='Авторы произведения').length,2);
 assert(rose.completeProperties.includes('Авторы произведения'));
 for(const name of ['Схоластика','Ганза'])assert(!pkg.entities.find(e=>e.name===name)!.facts.some(f=>pkg.properties.find(p=>p.name===f.property)?.valueType==='date'));
 assert.equal(pkg.properties.find(p=>p.name==='Архитектурная традиция')?.learning?.choice,'off','Nested architecture styles are suitable for self-check, not mutually exclusive options');
});

test('XIII source reimport keeps shared identities, fact IDs, learning targets and cover stable',()=>{
 const pkg=parseV3(JSON.parse(readFileSync(new URL('../examples/century13-europe/bundle.json',import.meta.url),'utf8'))),first=buildImportPlan(pkg,emptyBundle(),{},'first');
 const next=buildImportPlan(pkg,first.bundle,{deck:first.deckId!},'second');
 assert.deepEqual(next.issues,[]);assert.equal(next.stats.newEntities,0);assert.equal(next.stats.newFacts,0);
 assert.deepEqual(next.resetFactIds,[]);assert.equal(next.bundle.entities.length,first.bundle.entities.length);
 assert.deepEqual(canonicalTargets(next.bundle,next.deckId!).map(t=>t.targetId).sort(),canonicalTargets(first.bundle,first.deckId!).map(t=>t.targetId).sort());
 assert.deepEqual(next.bundle.decks!.find(d=>d.id===next.deckId)?.cover,first.bundle.decks!.find(d=>d.id===first.deckId)?.cover);
});

test('XIII licensed WebP assets match their provenance hashes',()=>{
 const root=new URL('../examples/century13-europe/',import.meta.url),records=JSON.parse(readFileSync(new URL('media-sources.json',root),'utf8'));
 assert.equal(records.length,29);assert.equal(new Set(records.map((r:any)=>r.file)).size,29);
 for(const record of records){const bytes=readFileSync(new URL(record.file,root));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256);assert(record.author&&record.licenseName&&record.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File:'));}
});

test('XIII actual source produces valid choices, author sets, 3–5 chronology items and period tasks',()=>{
 const pkg=parseV3(JSON.parse(readFileSync(new URL('../examples/century13-europe/bundle.json',import.meta.url),'utf8')));
 const plan=buildImportPlan(pkg,emptyBundle(),{},'actual-xiii'),b=plan.bundle,targets=canonicalTargets(b,plan.deckId!);
 const covered=new Set(targets.map(i=>i.entityId));assert(plan.memberEntityIds.every(id=>covered.has(id)),'Every member must have a learning target');
 assert(targets.filter(i=>i.dateEdge==='start').length>=20);
 const defs=new Map(b.properties!.map(p=>[p.id,p]));
 const conventional=b.entities.find(e=>e.name==='Великое междуцарствие')!;
 assert(targets.filter(i=>i.entityId===conventional.id).every(i=>defs.get(b.facts.find(f=>f.id===i.factId)?.key??'')?.valueKind!=='date'));
 const ready=[];const formats=new Set<string>();let composed=0;
 for(const item of targets){
  const memory=triagedMemory(item,'red','xiii',0),q=composeUnit(b,memory,plan.deckId!,'choice')??composeUnit(b,memory,plan.deckId!,'multi_choice')??composeUnit(b,memory,plan.deckId!,'recall_reveal');
  if(!q)continue;
  const contract=compileTaskContract(b,q);assert(contract.primaryGoals.length>0);formats.add(q.recipe.format);composed++;
  ready.push({recipe:q.recipe,items:q.items,goals:contract.primaryGoals});
  if(contract.response.kind==='choice'){
   const expected=contract.response.expected;assert(q.options.some(o=>o.id===expected));
   assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length);
  }
 }
 assert(composed>100);assert(formats.has('multi_choice'),'Both authors must remain answerable');
 const order=buildLearningChronology(b,ready,[],[],0);assert(order);assert.equal(order.recipe.format,'sort');assert(order.items.length>=3&&order.items.length<=5);compileTaskContract(b,order);
 const periodOnly=ready.filter(p=>p.items[0].dateEdge==='start');const starts=buildLearningChronology(b,periodOnly,[],[],0);assert(starts);assert(starts.items.every(i=>i.dateEdge==='start'));compileTaskContract(b,starts);
 for(const width of [320,393,1440]){const bands=buildIntervalGroup(b,ready,[],width);assert(bands,'Period bands at '+width);assert(bands.items.length>=3&&bands.items.length<=5);compileTaskContract(b,bands);}
 const whole=targets.find(i=>!i.dateEdge&&b.facts.find(f=>f.id===i.factId)?.datePrecision==='range')!;
 const range=composeUnit(b,triagedMemory(whole,'red','',0),plan.deckId!,'choice')!;
 const endpoint=buildEndpointTask(b,range,undefined,[]);assert(endpoint);compileTaskContract(b,endpoint);
 const imageRecipes=recipes(b).filter(r=>r.tag===plan.deckId&&r.answerKey==='identity');assert(imageRecipes.length);
 for(const r of imageRecipes)for(const i of eligible(b,r))assert(['Архитектурный памятник','Картина'].includes(b.entityTypes!.find(t=>t.id===b.entities.find(e=>e.id===i.entityId)!.type)!.name));
 assert(imageRecipes.some(r=>r.answerPresentation==='image'),'Name → image must be available');
});
