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

const raw=()=>JSON.parse(readFileSync(new URL('../examples/century16-europe/bundle.json',import.meta.url),'utf8'));
test('XVI source has sourced European scope, explicit offices, full periods and truthful attribution',()=>{
 const pkg=parseV3(raw());assert(pkg.deck);assert(pkg.deck.members.length>=90&&pkg.deck.members.length<=155);
 for(const e of pkg.entities){assert(e.description&&e.description.length>=35,e.name);for(const f of e.facts){assert(f.source?.url||f.sources?.length);assert.equal(f.verification,'verified');}for(const image of e.images){assert(image.file.endsWith('.webp'));assert(image.license&&image.sourceUrl);if(!['Картина','Архитектурный памятник','Скульптура'].includes(e.type))assert.equal(image.recognition,false);}}
 for(const [entity,property]of [['Карл V','Правление в Кастилии и Арагоне'],['Иван IV Грозный','Царствование в России'],['Яков VI Шотландский','Правление в Шотландии'],['Генрих III Французский','Правление во Франции']])assert(pkg.entities.find(e=>e.name===entity)!.facts.some(f=>f.property===property));
 const apostle=pkg.entities.find(e=>e.name==='«Апостол» московского издания')!;assert.equal(apostle.facts.filter(f=>f.property==='Печатники издания').length,2);assert(apostle.completeProperties.includes('Печатники издания'));
 assert.equal(pkg.properties.find(p=>p.name==='Архитектурная традиция')!.learning!.choice,'off');
 for(const name of ['Реформация','Контрреформация','Нидерландская революция'])assert(pkg.entities.find(e=>e.name===name)!.facts.every(f=>f.property!=='Период события'||f.learnable===false));
 assert.deepEqual(pkg.entities.find(e=>e.name==='Роспуск монастырей в Англии')!.facts.find(f=>f.property==='Период события')!.value,{start:1536,end:1540});
 assert(pkg.entities.find(e=>e.name==='«Четыре апостола»')!.aliases.includes('The Four Apostles'),'The Dürer work must not resolve to the generic Four Evangelists article');

});

test('XVI real source offers valid questions, multi-author answers, chronology and period mechanics',()=>{
 const plan=buildImportPlan(parseV3(raw()),emptyBundle(),{},'xvi'),b=plan.bundle;assert.deepEqual(plan.issues,[]);const targets=canonicalTargets(b,plan.deckId!);
 assert.equal(plan.memberEntityIds.length,raw().deck.members.length,'Distinct declared objects must not collapse through shared source-title aliases');
 const covered=new Set(targets.map(i=>i.entityId));assert(plan.memberEntityIds.every(id=>covered.has(id)));assert(targets.filter(i=>i.dateEdge==='start').length>=20);

 const ready=[];let multi=false;
 for(const item of targets){const m=triagedMemory(item,'red','test',0),q=composeUnit(b,m,plan.deckId!,'choice')??composeUnit(b,m,plan.deckId!,'multi_choice')??composeUnit(b,m,plan.deckId!,'recall_reveal');if(!q)continue;const c=compileTaskContract(b,q);assert(c.primaryGoals.length);multi ||= q.recipe.format==='multi_choice';ready.push({recipe:q.recipe,items:q.items,goals:c.primaryGoals});if(c.response.kind==='choice'){const expected=c.response.expected;assert(q.options.some(o=>o.id===expected));assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length);}}
 assert(multi);const order=buildLearningChronology(b,ready,[],[],0);assert(order&&order.items.length>=3&&order.items.length<=5);compileTaskContract(b,order);
 const starts=buildLearningChronology(b,ready.filter(p=>p.items[0].dateEdge==='start'),[],[],0);assert(starts&&starts.items.every(i=>i.dateEdge==='start'));compileTaskContract(b,starts);
 const dated=ready.filter(p=>!p.items[0].dateEdge&&b.facts.find(f=>f.id===p.items[0].factId)?.datePrecision==='year'),pointOrder=buildLearningChronology(b,dated,[],[],0),conveyor=buildLearningChronology(b,dated,[],pointOrder?[pointOrder]:[],0);assert.equal(conveyor?.presentation,'conveyor');compileTaskContract(b,conveyor!);
 for(const width of [320,393,1440]){const bands=buildIntervalGroup(b,ready,[],width);assert(bands);compileTaskContract(b,bands);}
 const sharedNames=new Set(['Генрих VII','Изабелла I Кастильская','Фердинанд II Арагонский','Максимилиан I','Иван III','Леонардо да Винчи','Альбрехт Дюрер','Микеланджело Буонарроти']),newReady=ready.filter(p=>p.items.every(i=>!sharedNames.has(i.name)));
 const ownBands=buildIntervalGroup(b,newReady,[],393);assert(ownBands,'XVI periods must work without inherited XIV examples');compileTaskContract(b,ownBands);
 const ownStarts=buildLearningChronology(b,newReady.filter(p=>p.items[0].dateEdge==='start'),[],[],0);assert(ownStarts&&ownStarts.items.length>=3);compileTaskContract(b,ownStarts);
 const rangeItem=targets.find(i=>!i.dateEdge&&b.facts.find(f=>f.id===i.factId)?.datePrecision==='range')!,range=composeUnit(b,triagedMemory(rangeItem,'red','',0),plan.deckId!,'choice')!;assert(buildEndpointTask(b,range,undefined,[]));
});

test('XVI imports with XIII/XIV/XV without collisions; reimport does not reset identities or targets',()=>{
 const a=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century13-europe/bundle.json',import.meta.url),'utf8'))),emptyBundle(),{},'xiii');
 const xiv=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century14-europe/bundle.json',import.meta.url),'utf8'))),a.bundle,{},'xiv');assert.deepEqual(xiv.issues,[]);const xv=buildImportPlan(parseV3(JSON.parse(readFileSync(new URL('../examples/century15-europe/bundle.json',import.meta.url),'utf8'))),xiv.bundle,{},'xv');assert.deepEqual(xv.issues,[]);const p=parseV3(raw()),b=buildImportPlan(p,xv.bundle,{},'xvi');assert.deepEqual(b.issues,[]);
 const second=buildImportPlan(p,b.bundle,{deck:b.deckId!},'again');assert.deepEqual(second.issues,[]);assert.equal(second.stats.newEntities,0);assert.equal(second.stats.newFacts,0);assert.deepEqual(second.resetFactIds,[]);
 assert.deepEqual(canonicalTargets(second.bundle,second.deckId!).map(i=>i.targetId).sort(),canonicalTargets(b.bundle,b.deckId!).map(i=>i.targetId).sort());
});

test('XVI media files have WebP signatures and verified provenance hashes',()=>{
 const root=new URL('../examples/century16-europe/',import.meta.url),records=JSON.parse(readFileSync(new URL('media-sources.json',root),'utf8'));assert(records.length>=25);assert.equal(new Set(records.map((r:any)=>r.file)).size,records.length);
 for(const r of records){const bytes=readFileSync(new URL(r.file,root));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.equal(createHash('sha256').update(bytes).digest('hex'),r.sha256);assert(r.author&&r.licenseName&&r.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File:'));}
});
