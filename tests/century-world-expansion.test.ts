import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseV3} from '../src/lib/engi/import/schema-v3';
import {buildImportPlan} from '../src/lib/engi/import/semantic-merge';
import {emptyBundle} from '../src/db/repositories';
import {canonicalTargets} from '../src/lib/engi/questions/recipe-factory';
import {composeUnit,compositionContext} from '../src/lib/engi/session/composer';
import {triagedMemory} from '../src/lib/engi/learning/bootstrap';
import {compileTaskContract} from '../src/lib/engi/study-core/compiler';

const read=(path:string)=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const baseline=read('tests/fixtures/century-world-baseline.json'),events=read('examples/century-world-expansion/events.json').events;
const selected=(c:number)=>events.filter((e:any)=>e.centuries.includes(c));
const current=(c:number)=>read(baseline.find((p:any)=>p.century===c).path+'/bundle.json');
const stable=(value:any):any=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
function original(c:number){const p=current(c),added=new Set(selected(c).map((e:any)=>e.name));p.entities=p.entities.filter((e:any)=>!added.has(e.name));p.deck.members=p.deck.members.filter((e:any)=>!added.has(e.name));return p;}

test('world expansion preserves every original member, fact, property, selected field and image in all eight decks',()=>{
 for(const snapshot of baseline){const p=current(snapshot.century),old=original(snapshot.century);assert.equal(p.deck.name,snapshot.deckName,'Deck identity must not change on update');assert.equal(p.entities.length,snapshot.entities+selected(snapshot.century).length);assert.equal(p.deck.members.length,snapshot.members+selected(snapshot.century).length);const fingerprint=createHash('sha256').update(JSON.stringify(stable({entities:old.entities,properties:old.properties,members:old.deck.members,learning:old.deck.learning}))).digest('hex');assert.equal(fingerprint,snapshot.fingerprint,'Existing learning data must stay byte-semantically unchanged');assert.deepEqual(p.deck.cover??null,snapshot.cover);for(const [file,sha]of Object.entries(snapshot.mediaHashes)){const bytes=readFileSync(new URL('../'+snapshot.path+'/'+file,import.meta.url));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,'Original media bytes must remain unchanged');}}
});

test('all added world events are sourced, individually identifiable and never add a Russia-focused section',()=>{
 assert.equal(events.length,80);assert.equal(events.reduce((n:number,e:any)=>n+e.centuries.length,0),81);
 for(const snapshot of baseline){const p=parseV3(current(snapshot.century));for(const spec of selected(snapshot.century)){const e=p.entities.find(e=>e.name===spec.name);assert(e,spec.name);assert.equal(e.type,'Событие');assert(e.tags.includes('Всемирная история'));assert(!e.tags.some(t=>/Россия|Русь|Москов|Санкт-Петербург/.test(t)));assert(e.description&&e.description.length>=60);assert.equal(e.aliases.length,0,'A shared source page must not merge distinct events');for(const f of e.facts){assert.equal(f.verification,'verified');assert(f.source?.url?.startsWith('https://'));}const dated=e.facts.find(f=>f.property===('year'in (typeof spec.date==='object'&&!Array.isArray(spec.date)?spec.date:{})||typeof spec.date==='number'?'Год события':'Период события'))!;assert(dated);if(Array.isArray(spec.date))assert.deepEqual(dated.value,{start:spec.date[0],end:spec.date[1]});else assert.deepEqual(dated.value,spec.date);}}
 assert(selected(16).some((e:any)=>e.name==='Битва при Сэкигахаре'&&e.date===1600));assert(!selected(17).some((e:any)=>e.name==='Битва при Сэкигахаре'));
 const vijayanagara=current(14).entities.find((e:any)=>e.name==='Основание Виджаянагара');assert.equal(vijayanagara.facts.find((f:any)=>f.property==='Год события').learnable,false,'The traditional 1336 foundation must not be treated as an exact learning date');
});

test('upgrading each existing deck preserves all old target IDs and gives every added event a compilable goal',()=>{
 for(const snapshot of baseline){const c=snapshot.century,old=buildImportPlan(parseV3(original(c)),emptyBundle(),{},'before-'+c);assert.deepEqual(old.issues,[]);const before=canonicalTargets(old.bundle,old.deckId!),next=buildImportPlan(parseV3(current(c)),old.bundle,{deck:old.deckId!},'after-'+c);assert.deepEqual(next.issues,[]);assert.equal(next.deckId,old.deckId);assert.deepEqual(next.resetFactIds,[]);const targets=canonicalTargets(next.bundle,next.deckId!),ids=new Set(targets.map(t=>t.targetId));assert(before.every(t=>ids.has(t.targetId)),'An update must not replace an existing goal');const context=compositionContext(next.bundle);
  for(const spec of selected(c)){const entity=next.bundle.entities.find(e=>e.name===spec.name)!;const units=targets.filter(t=>t.entityId===entity.id);assert(units.length,spec.name+' must have an enabled learning goal after update');for(const i of units){const memory=triagedMemory(i,'red','world',0),q=composeUnit(next.bundle,memory,next.deckId!,'choice',[],context)??composeUnit(next.bundle,memory,next.deckId!,'recall_reveal',[],context);assert(q,spec.name);const contract=compileTaskContract(next.bundle,q);assert(contract.primaryGoals.length);if(contract.response.kind==='choice'){const expected=contract.response.expected;assert(q.options.some(o=>o.id===expected));}}if(spec.significance)assert(units.every(t=>next.bundle.facts.find(f=>f.id===t.factId)?.key!==next.bundle.properties!.find(p=>p.name==='Год события')!.id),'Traditional foundation years must not become exact-year goals');}
  const again=buildImportPlan(parseV3(current(c)),next.bundle,{deck:next.deckId!},'again-'+c);assert.deepEqual(again.issues,[]);assert.equal(again.stats.newEntities,0);assert.equal(again.stats.newFacts,0);assert.deepEqual(again.resetFactIds,[]);
 }
});

test('all eight updates merge into their original decks without losing old goals or duplicating cross-century Haiti',()=>{
 let bundle=emptyBundle();const decks=new Map<number,string>(),oldTargets=new Map<number,Set<string>>();
 for(const snapshot of baseline){const p=buildImportPlan(parseV3(original(snapshot.century)),bundle,{},'base-'+snapshot.century);assert.deepEqual(p.issues,[]);bundle=p.bundle;decks.set(snapshot.century,p.deckId!);}
 for(const [c,id]of decks)oldTargets.set(c,new Set(canonicalTargets(bundle,id).map(t=>t.targetId)));
 for(const snapshot of baseline){const c=snapshot.century,p=buildImportPlan(parseV3(current(c)),bundle,{deck:decks.get(c)!},'update-'+c);assert.deepEqual(p.issues,[]);assert.deepEqual(p.resetFactIds,[]);bundle=p.bundle;}
 assert.equal(bundle.decks!.length,8);for(const [c,id]of decks){const actual=new Set(canonicalTargets(bundle,id).map(t=>t.targetId));assert([...oldTargets.get(c)!].every(t=>actual.has(t)));}
 const haiti=bundle.entities.filter(e=>e.name==='Гаитянская революция');assert.equal(haiti.length,1);const a=canonicalTargets(bundle,decks.get(18)!).filter(t=>t.entityId===haiti[0].id).map(t=>t.targetId).sort(),b=canonicalTargets(bundle,decks.get(19)!).filter(t=>t.entityId===haiti[0].id).map(t=>t.targetId).sort();assert(a.length>=2);assert.deepEqual(a,b);
 for(const snapshot of baseline){const p=buildImportPlan(parseV3(current(snapshot.century)),bundle,{deck:decks.get(snapshot.century)!},'repeat-'+snapshot.century);assert.deepEqual(p.issues,[]);assert.equal(p.stats.newEntities,0);assert.equal(p.stats.newFacts,0);assert.deepEqual(p.resetFactIds,[]);bundle=p.bundle;}
});
