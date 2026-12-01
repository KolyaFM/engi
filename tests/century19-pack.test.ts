import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseV3} from '../src/lib/engi/import/schema-v3';
import {buildImportPlan} from '../src/lib/engi/import/semantic-merge';
import {emptyBundle} from '../src/db/repositories';
import {canonicalTargets} from '../src/lib/engi/questions/recipe-factory';
import {composeUnit} from '../src/lib/engi/session/composer';
import {triagedMemory} from '../src/lib/engi/learning/bootstrap';
import {compileTaskContract} from '../src/lib/engi/study-core/compiler';
import {buildLearningChronology} from '../src/services/learning-chronology';
import {buildIntervalGroup} from '../src/services/interval-group-composition';
import {buildEndpointTask} from '../src/services/interval-composition';

const raw=()=>JSON.parse(readFileSync(new URL('../examples/century19-europe/bundle.json',import.meta.url),'utf8'));
test('XIX source has sourced European scope, explicit offices, full periods and truthful attribution',()=>{
 const pkg=parseV3(raw());assert(pkg.deck);assert(pkg.deck.members.length>=90&&pkg.deck.members.length<=180);
 for(const e of pkg.entities){assert(e.description&&e.description.length>=35,e.name);for(const f of e.facts){assert(f.source?.url||f.sources?.length);assert.equal(f.verification,'verified');}for(const image of e.images){assert(image.file.endsWith('.webp'));assert(image.license&&image.sourceUrl);if(!['Картина','Архитектурный памятник','Скульптура'].includes(e.type))assert.equal(image.recognition,false);}}
 assert.deepEqual(pkg.entities.find(e=>e.name==='Крымская война')!.facts.find(f=>f.property==='Период события')!.value,{start:1853,end:1856});
 for(const [name,property,value]of [['Виктория','Правление в Соединённом королевстве',{start:1837,end:1901}],['Франц II/I Габсбург','Императорская власть в Австрии',{start:1804,end:1835}],['Вильгельм I','Императорская власть в Германской империи',{start:1871,end:1888}],['Виктор Эммануил II','Правление в Италии',{start:1861,end:1878}],['Наполеон Бонапарт','Первое императорское правление во Франции',{start:1804,end:1814}],['Николай II','Правление в Российской империи',{start:1894,end:1917}]])assert.deepEqual(pkg.entities.find(e=>e.name===name)!.facts.find(f=>f.property===property)!.value,value);
 assert(pkg.entities.find(e=>e.name==='Людовик XVIII')!.facts.every(f=>f.property!=='Правление во Франции'||f.learnable===false));
 const manifesto=pkg.entities.find(e=>e.name==='«Манифест Коммунистической партии»')!;assert.equal(manifesto.facts.filter(f=>f.property==='Авторы произведения').length,2);assert(manifesto.completeProperties.includes('Авторы произведения'));
 assert(pkg.entities.some(e=>e.name==='«Капитал»: первый том'));
 assert(pkg.entities.some(e=>e.name==='Великая парламентская реформа'),'Title must distinguish the 1832 act from later franchise reforms');
 assert(pkg.entities.some(e=>e.name==='Открытие Эйфелевой башни'),'Visible question must not treat all Paris world fairs as one dated event');
 assert(pkg.entities.filter(e=>e.type==='Музыкальное произведение').length>=5);
 assert.equal(pkg.properties.find(p=>p.name==='Архитектурная традиция')!.learning!.choice,'off');
 assert(!pkg.entities.find(e=>e.name==='Промышленный переворот')!.facts.some(f=>f.property==='Период события'&&f.learnable!==false));


});

test('XIX real source offers valid questions, multi-author answers, chronology and period mechanics',()=>{
 const plan=buildImportPlan(parseV3(raw()),emptyBundle(),{},'xix'),b=plan.bundle;assert.deepEqual(plan.issues,[]);const targets=canonicalTargets(b,plan.deckId!);
 assert.equal(plan.memberEntityIds.length,raw().deck.members.length,'Distinct declared objects must not collapse through shared source-title aliases');
 const covered=new Set(targets.map(i=>i.entityId));assert(plan.memberEntityIds.every(id=>covered.has(id)));assert(targets.filter(i=>i.dateEdge==='start').length>=20);

 const ready=[];let multi=false;
 for(const item of targets){const m=triagedMemory(item,'red','test',0),q=composeUnit(b,m,plan.deckId!,'choice')??composeUnit(b,m,plan.deckId!,'multi_choice')??composeUnit(b,m,plan.deckId!,'recall_reveal');if(!q)continue;const c=compileTaskContract(b,q);assert(c.primaryGoals.length);multi ||= q.recipe.format==='multi_choice';ready.push({recipe:q.recipe,items:q.items,goals:c.primaryGoals});if(c.response.kind==='choice'){const expected=c.response.expected;assert(q.options.some(o=>o.id===expected));assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length);}}
 assert(multi);const order=buildLearningChronology(b,ready,[],[],0);assert(order&&order.items.length>=3&&order.items.length<=5);compileTaskContract(b,order);
 const starts=buildLearningChronology(b,ready.filter(p=>p.items[0].dateEdge==='start'),[],[],0);assert(starts&&starts.items.every(i=>i.dateEdge==='start'));compileTaskContract(b,starts);
 const dated=ready.filter(p=>!p.items[0].dateEdge&&b.facts.find(f=>f.id===p.items[0].factId)?.datePrecision==='year'),pointOrder=buildLearningChronology(b,dated,[],[],0),conveyor=buildLearningChronology(b,dated,[],pointOrder?[pointOrder]:[],0);assert.equal(conveyor?.presentation,'conveyor');compileTaskContract(b,conveyor!);
 for(const width of [320,393,1440]){const bands=buildIntervalGroup(b,ready,[],width);assert(bands);compileTaskContract(b,bands);}
 const sharedNames=new Set(['Наполеон Бонапарт','Георг III','Павел I','Война Второй коалиции','Консульство во Франции','Промышленный переворот','Иоганн Вольфганг Гёте','Фридрих Шиллер']),newReady=ready.filter(p=>p.items.every(i=>!sharedNames.has(i.name)));
 const ownBands=buildIntervalGroup(b,newReady,[],393);assert(ownBands,'XIX periods must work without inherited XVII examples');compileTaskContract(b,ownBands);
 const ownStarts=buildLearningChronology(b,newReady.filter(p=>p.items[0].dateEdge==='start'),[],[],0);assert(ownStarts&&ownStarts.items.length>=3);compileTaskContract(b,ownStarts);
 const rangeItem=targets.find(i=>!i.dateEdge&&b.facts.find(f=>f.id===i.factId)?.datePrecision==='range')!,range=composeUnit(b,triagedMemory(rangeItem,'red','',0),plan.deckId!,'choice')!;assert(buildEndpointTask(b,range,undefined,[]));
});

test('XIX imports with XIII/XIV/XV/XVI/XVII/XVIII without collisions; reimport does not reset identities or targets',()=>{
 const a=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century13-europe/bundle.json',import.meta.url),'utf8'))),emptyBundle(),{},'xiii');
 const xiv=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century14-europe/bundle.json',import.meta.url),'utf8'))),a.bundle,{},'xiv');assert.deepEqual(xiv.issues,[]);const xv=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century15-europe/bundle.json',import.meta.url),'utf8'))),xiv.bundle,{},'xv');assert.deepEqual(xv.issues,[]);const xvi=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century16-europe/bundle.json',import.meta.url),'utf8'))),xv.bundle,{},'xvi');assert.deepEqual(xvi.issues,[]);const xvii=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century17-europe/bundle.json',import.meta.url),'utf8'))),xvi.bundle,{},'xvii');assert.deepEqual(xvii.issues,[]);const xviii=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century18-europe/bundle.json',import.meta.url),'utf8'))),xvii.bundle,{},'xviii');assert.deepEqual(xviii.issues,[]);const p=parseV3(raw()),b=buildImportPlan(p,xviii.bundle,{},'xix');assert.deepEqual(b.issues,[]);
 const second=buildImportPlan(p,b.bundle,{deck:b.deckId!},'again');assert.deepEqual(second.issues,[]);assert.equal(second.stats.newEntities,0);assert.equal(second.stats.newFacts,0);assert.deepEqual(second.resetFactIds,[]);
 assert.deepEqual(canonicalTargets(b.bundle,xviii.deckId!).map(i=>i.targetId).sort(),canonicalTargets(xviii.bundle,xviii.deckId!).map(i=>i.targetId).sort(),'Shared XVIII target IDs must survive the next century');
 for(const previous of [a,xiv,xv,xvi,xvii])assert.deepEqual(canonicalTargets(b.bundle,previous.deckId!).map(i=>i.targetId).sort(),canonicalTargets(xviii.bundle,previous.deckId!).map(i=>i.targetId).sort(),'Every previous deck must preserve its goals');

 assert.deepEqual(canonicalTargets(second.bundle,second.deckId!).map(i=>i.targetId).sort(),canonicalTargets(b.bundle,b.deckId!).map(i=>i.targetId).sort());
});

test('XIX media files have WebP signatures and verified provenance hashes',()=>{
 const root=new URL('../examples/century19-europe/',import.meta.url),records=JSON.parse(readFileSync(new URL('media-sources.json',root),'utf8'));assert(records.length>=25);assert.equal(new Set(records.map((r:any)=>r.file)).size,records.length);
 for(const r of records){const bytes=readFileSync(new URL(r.file,root));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.equal(createHash('sha256').update(bytes).digest('hex'),r.sha256);assert(r.author&&r.licenseName&&r.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File:'));}
});
