import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseV3,packageMediaPaths} from '../src/lib/engi/import/schema-v3';
import {buildImportPlan} from '../src/lib/engi/import/semantic-merge';
import {validateImport} from '../src/lib/engi/validate';
import {deckCover} from '../src/components/collections/deck-presentation';
import {canonicalTargets} from '../src/lib/engi/questions/recipe-factory';
import {emptyBundle,putBundle} from '../src/db/repositories';
import {EngiDB} from '../src/db/engi-db';
import {exportBackup,restoreBackup} from '../src/services/backup-service';
import {mediaStore} from '../src/media/media-store';
import {sha256} from '../src/services/pack-format';
import {removeInstalledPack} from '../src/services/pack-removal';
import {prepareDeclarativePack,planDeclarativeImport} from '../src/services/declarative-pack';
import {mkdtemp,writeFile,mkdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

const image={file:'media/cover.png',license:'CC0',sourceUrl:'https://example.org/photo'};
const raw=()=>({schemaVersion:3,name:'Колода',entities:[{name:'Событие',type:'Событие'}],deck:{name:'Колода',members:[{name:'Событие',type:'Событие'}]}});

test('v3 accepts standalone covers without adding learning content and preserves old packages',()=>{
 const base=parseV3(raw()),pkg=parseV3({...raw(),deck:{...raw().deck,cover:image}});
 assert.deepEqual(packageMediaPaths(base),[]);
 assert.deepEqual(packageMediaPaths(pkg),['media/cover.png']);
 const old=buildImportPlan(base,emptyBundle(),{},'old');
 const next=buildImportPlan(pkg,old.bundle,{deck:old.deckId!},'new',{'media/cover.png':'engi-media://'+'a'.repeat(64)});
 assert.deepEqual(next.issues,[]);
 assert.equal(next.bundle.entities.length,old.bundle.entities.length);
 assert.deepEqual(canonicalTargets(next.bundle),canonicalTargets(old.bundle));
 const deck=next.bundle.decks![0];
 assert.equal(deck.cover?.url,'engi-media://'+'a'.repeat(64));
 assert.equal(deckCover(next.bundle,deck).media?.url,deck.cover?.url);
 assert.equal(deckCover(next.bundle,deck).fit,'cover');
 assert.equal(validateImport(next.bundle,emptyBundle(),true).decks![0].cover?.license,'CC0');
 const omitted=buildImportPlan(base,next.bundle,{deck:deck.id},'omitted');
 assert.deepEqual(omitted.bundle.decks![0].cover,deck.cover);
 const cleared=buildImportPlan(parseV3({...raw(),deck:{...raw().deck,cover:null}}),next.bundle,{deck:deck.id},'clear');
 assert.equal(cleared.bundle.decks![0].cover,undefined);
 assert.equal(deckCover(cleared.bundle,cleared.bundle.decks![0]).media,undefined);
});

test('pack builder and normal importer include cover-only files and reject missing files',async()=>{
 const root=await mkdtemp(join(tmpdir(),'engi-cover-')),d=new EngiDB('cover-file-'+crypto.randomUUID());
 try{
  await mkdir(join(root,'media'));
  await writeFile(join(root,'media/cover.png'),Uint8Array.from([137,80,78,71,13,10,26,10,0]));
  await writeFile(join(root,'bundle.json'),JSON.stringify({...raw(),deck:{...raw().deck,cover:image}}));
  const output=join(root,'cover.engi');
  execFileSync(process.execPath,['--import','tsx','scripts/build-engi-pack.mjs',root,output],{windowsHide:true,stdio:'pipe'});
  const prepared=await prepareDeclarativePack(new Blob([new Uint8Array(await readFile(output))]),d);assert(prepared);
  assert.equal(prepared.files.length,1);
  assert.equal(prepared.files[0].path,'media/cover.png');
  const plan=planDeclarativeImport(prepared);assert.equal(plan.bundle.media.length,0);
  assert.equal(plan.bundle.decks![0].cover?.url,'engi-media://'+prepared.files[0].sha256);
  await rm(join(root,'media/cover.png'));
  assert.throws(()=>execFileSync(process.execPath,['--import','tsx','scripts/build-engi-pack.mjs',root,output],{windowsHide:true,stdio:'pipe'}));
 }finally{d.close();await d.delete();await rm(root,{recursive:true,force:true});}
});

test('cover cache cleanup removes orphaned bytes and retains covers used by another deck',async(t)=>{
 const d=new EngiDB('cover-cleanup-'+crypto.randomUUID()),hash='b'.repeat(64),removed:string[]=[];
 t.mock.method(mediaStore,'remove',async(value:string)=>{removed.push(value);});
 try{
  await d.decks.bulkPut([{id:'owned',name:'A',origin:'pack',learning:{imageRecognition:true},cover:{url:'engi-media://'+hash,license:'CC0'}},{id:'personal',name:'B',origin:'user',learning:{imageRecognition:true},cover:{url:'engi-media://'+hash,license:'CC0'}}]);
  const pack={packId:'cover-pack',packVersion:1,name:'A',createdAt:new Date().toISOString(),installedAt:new Date().toISOString(),entityIds:[],factIds:[],mediaIds:[],tagIds:[],entityTags:[],deckIds:['owned'],files:[{path:'media/cover.png',bytes:10,sha256:hash,mime:'image/png'}]};
  await d.installedPacks.put(pack);
  await removeInstalledPack(pack.packId,d);
  assert.deepEqual(removed,[]);assert(await d.decks.get('personal'));assert(!await d.decks.get('owned'));
  await d.decks.delete('personal');await d.installedPacks.put(pack);
  await removeInstalledPack(pack.packId,d);assert.deepEqual(removed,[hash]);
 }finally{d.close();await d.delete();}
});

test('cover can reuse an entity file and default presentation remains automatic',()=>{
 const pkg=parseV3({...raw(),entities:[{...raw().entities[0],images:[image]}],deck:{...raw().deck,cover:image}});
 assert.deepEqual(packageMediaPaths(pkg),['media/cover.png']);
 const plan=buildImportPlan(pkg,emptyBundle(),{},'reuse');
 const deck=plan.bundle.decks![0];delete deck.cover;
 assert.equal(deckCover(plan.bundle,deck).media?.url,'media/cover.png');
 deck.cover={url:'media/cover.png',license:'CC0'};deck.userModified=true;
 const next=buildImportPlan(parseV3({...raw(),deck:{...raw().deck,cover:null}}),plan.bundle,{deck:deck.id},'keep-personal');
 assert.deepEqual(next.bundle.decks![0].cover,deck.cover);
});

test('backup includes bytes owned only by a deck cover and restores them',async(t)=>{
 const blob=new Blob([Uint8Array.from([137,80,78,71,13,10,26,10,0])],{type:'image/png'}),hash=await sha256(blob),stored=new Map([[hash,blob]]);
 t.mock.method(mediaStore,'getBlob',async(key:string)=>{const value=stored.get(key);if(!value)throw Error('Missing bytes');return value;});
 t.mock.method(mediaStore,'has',async(key:string)=>stored.has(key));
 t.mock.method(mediaStore,'put',async(key:string,value:Blob)=>{stored.set(key,value);});
 const a=new EngiDB('cover-export-'+crypto.randomUUID()),b=new EngiDB('cover-restore-'+crypto.randomUUID());
 try{
  const bundle=emptyBundle();bundle.decks=[{id:'d',name:'Колода',learning:{imageRecognition:true},cover:{url:'engi-media://'+hash,license:'CC0',sourceUrl:'https://example.org/photo'}}];
  await putBundle(a,bundle);
  const backup=await exportBackup(a);assert.equal(backup.userMedia.length,1);assert.equal(backup.userMedia[0].hash,hash);
  stored.clear();await restoreBackup(backup,b);
  assert.equal((await b.decks.get('d'))?.cover?.url,'engi-media://'+hash);assert(stored.has(hash));
 }finally{a.close();b.close();await a.delete();await b.delete();}
});

test('failed backup restore retains repaired bytes referenced by an existing cover',async(t)=>{
 const blob=new Blob([Uint8Array.from([137,80,78,71,13,10,26,10,0])],{type:'image/png'}),hash=await sha256(blob),stored=new Map<string,Blob>();
 t.mock.method(mediaStore,'has',async(key:string)=>stored.has(key));
 t.mock.method(mediaStore,'put',async(key:string,value:Blob)=>{stored.set(key,value);});
 t.mock.method(mediaStore,'remove',async(key:string)=>{stored.delete(key);});
 const d=new EngiDB('cover-restore-failure-'+crypto.randomUUID());
 try{
  const backup=await exportBackup(d);
  await d.decks.put({id:'existing',name:'Existing',learning:{imageRecognition:true},cover:{url:'engi-media://'+hash,license:'CC0'}});
  const event={id:'conflict',timestamp:new Date().toISOString(),recipe:'choice',level:'test',targetIds:[],payload:{answer:1}};
  await d.reviewEvents.put(event);
  backup.reviewEvents=[{...event,payload:{answer:2}}];
  backup.userMedia=[{hash,mime:'image/png',data:btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())))}];
  await assert.rejects(restoreBackup(backup,d),/Конфликт ID истории/);
  assert.equal((await d.decks.get('existing'))?.cover?.url,'engi-media://'+hash);
  assert(stored.has(hash));
 }finally{d.close();await d.delete();}
});
