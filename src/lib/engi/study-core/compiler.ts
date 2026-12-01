import {dateYear,formatHistoricalYear} from '../historical-date';
import {periodStart} from '../questions/period-start';
import {matchingResponseKey} from '../questions/matching-response-key';
import {yearInterval} from '../questions/date-interval';
import {orderingValues,compatibleOrder} from '../questions/ordering';
import type { Bundle, Fact, Item, Task } from '../types';
import { factValue, trusted, properties } from '../knowledge/properties';
import { defineGoal, type LearningGoal } from './goals';
import { validateContract, type Claim, type TaskContract } from './contracts';
import { discreteAnswer } from '../questions/timeline';
import {valueCue,valueOwners,refreshValueOwners} from '../questions/value-cue';
import {allowedMedia} from '../questions/exemplar-selector';
const version = (values: unknown[]) => JSON.stringify(values);
export function entityRevision(b: Bundle, id: string) {
  const e = b.entities.find(e => e.id === id && !e.archived && !e.mergedInto);
  if (!e) throw Error('Entity is unavailable');
  return version([e.id, e.type, e.name]);
}
export function factRevision(b: Bundle, f: Fact) {
  if (!trusted(f)) throw Error('Fact is unavailable');
  const media=f.valueKind==='image'?b.media.find(m=>m.id===f.valueMediaId&&!m.archived):undefined;if(f.valueKind==='image'&&(!media||media.entityId!==f.entityId))throw Error('Property image is unavailable');return version([f.entityId,f.key,factValue(f),...(media?[media.url]:[])]);
}
function factFor(b: Bundle, item: Item): Fact {
  const f = b.facts.find(f => f.id === item.factId);
  if (!f) throw Error('Fact is missing');
  factRevision(b, f);
  if(f.learnable===false)throw Error('Fact is not enabled for study');
  return f;
}
export function identityGoal(b: Bundle, entityId: string, skill: LearningGoal['skill']) {
  return defineGoal({ knowledge: {kind:'identity',key:entityId}, skill, direction:'forward', cueRole:'image-to-name',
    precision:'name', revision:entityRevision(b,entityId) });
}
export function associationGoal(b: Bundle, f: Fact, skill: LearningGoal['skill'], direction: LearningGoal['direction']='forward') {
  return defineGoal({ knowledge:{kind:'fact',key:f.id},skill,direction,cueRole:direction==='reverse'?'value-to-subject':'subject-to-value',
    precision:f.valueKind==='date'?f.datePrecision??'year':'value',revision:factRevision(b,f) });
}
export function periodStartGoal(b:Bundle,f:Fact,skill:LearningGoal['skill']){
 const start=periodStart(b,f);if(!start||!trusted(f))throw Error('Period start is unavailable');
 return defineGoal({knowledge:{kind:'fact',key:f.id},skill,direction:'forward',cueRole:'subject-to-value',precision:'period-start-year',revision:version([f.entityId,f.key,start.year])});
}
function claimForStart(b:Bundle,f:Fact):Claim{return {key:`fact-start:${f.id}`,revision:periodStartGoal(b,f,'recognition').revision,revealsGoalIds:['recognition','recall'].map(s=>periodStartGoal(b,f,s as LearningGoal['skill']).id)};}
export function completeSetGoal(b: Bundle, entityId: string, propertyId: string) {
  const rows=b.facts.filter(f=>f.entityId===entityId&&f.key===propertyId&&!f.archived);
  if (!rows.length || rows.some(f=>!trusted(f)||!f.completeSet||f.valueKind!=='entity'||f.learnable===false)) throw Error('Complete set is not confirmed');
  return defineGoal({knowledge:{kind:'complete-set',key:version([entityId,propertyId])},skill:'recognition',direction:'forward',cueRole:'subject',precision:'complete-set',
    revision:version([...new Set(rows.map(f=>factRevision(b,f)))].sort())});
}
export function claimForName(b: Bundle, id: string): Claim {
  return {key:`entity:${id}`,revision:entityRevision(b,id),revealsGoalIds:['recognition','recall'].map(skill=>identityGoal(b,id,skill as LearningGoal['skill']).id)};
}
export function claimForFact(b: Bundle, f: Fact): Claim {
  return {key:`fact:${f.id}`,revision:factRevision(b,f),revealsGoalIds:f.learnable===false?[]:['recognition','recall'].flatMap(skill=>['forward','reverse'].map(direction=>associationGoal(b,f,skill as LearningGoal['skill'],direction as LearningGoal['direction']).id)).concat(periodStart(b,f)?claimForStart(b,f).revealsGoalIds:[])};
}
/** Compiles the information actually rendered by the current StudyFeed, not every field in Item. */
export function compileTaskContract(b: Bundle, task: Task): TaskContract {
  if (!task.items.length) throw Error('Empty task');
  if(task.recipe.answerPresentation==='image'&&(task.options.some(o=>!o.image)||new Set(task.options.map(o=>o.image)).size!==task.options.length||task.recipe.answerKey==='identity'&&task.options.length!==4))throw Error('Image choices are incomplete or ambiguous');
  if(task.recipe.direction==='reverse')refreshValueOwners(b);
  const fmt=task.recipe.format, first=task.items[0], skill=fmt==='recall_reveal'?'recall':'recognition';
  const revisions: Record<string,string>={}, addClaim=(claim:Claim)=>{revisions[claim.key]=claim.revision;return claim;};
  for(const item of task.items){
    revisions[`entity:${item.entityId}`]=entityRevision(b,item.entityId);
    if(item.factId){const f=factFor(b,item);if(item.dateEdge==='start'){const start=periodStart(b,f);if(!start||item.year!==start.year||(!task.contextual&&item.answer!==formatHistoricalYear(start.year)))throw Error('Period start disagrees with graph');}revisions[`fact:${f.id}`]=factRevision(b,f);
      if(task.recipe.direction==='reverse'){
        const cue=valueCue(b,f);if(!cue||cue.key!==item.valueCue?.key||cue.text!==item.valueCue.text||item.entityId!==f.entityId||item.answerId!==f.entityId)throw Error('Reverse cue disagrees with graph');
        const owners=valueOwners(b,cue.key);if(task.recipe.format==='recall_reveal'&&owners.size!==1||task.options.some(o=>o.id!==item.answerId&&owners.has(o.id)))throw Error('Reverse answer is ambiguous');
        revisions[`value:${cue.key}`]=version([...owners].sort());
      }
      // The graph may change even while the cached task still contains the old answer.
      const expected=task.recipe.direction==='reverse'?f.entityId:f.valueEntityId;
      if(f.valueKind==='image'){const m=b.media.find(m=>m.id===f.valueMediaId&&!m.archived);if(item.answerId!==f.entityId||task.recipe.cue==='image'&&item.image!==m?.url||task.recipe.answerPresentation==='image'&&item.answerImage!==m?.url)throw Error('Image answer disagrees with graph');}
      if(f.valueKind==='entity'&&item.answerId!==expected)throw Error('Task answer disagrees with the graph');
    }
    if(item.answerEntityId)revisions[`entity:${item.answerEntityId}`]=entityRevision(b,item.answerEntityId);
    if(item.mediaId){const m=b.media.find(m=>m.id===item.mediaId&&!m.archived);if(!m||m.url!==item.image||m.entityId!==item.entityId)throw Error('Media is unavailable');revisions[`media:${m.id}`]=version([m.entityId,m.url,m.role,m.learningExemplar]);}
  }
  if(task.recipe.answerPresentation==='image')for(const option of task.options){const media=b.media.find(m=>m.id===option.mediaId&&!m.archived),owned=task.recipe.answerKey==='identity'?allowedMedia(b,option.id,task.recipe).some(m=>m.id===media?.id):b.facts.some(f=>trusted(f)&&f.entityId===option.id&&f.key===task.recipe.answerKey&&f.valueMediaId===media?.id);if(!media||media.url!==option.image||media.entityId!==option.id||!owned)throw Error('Image option is unavailable');revisions[`media:${media.id}`]=version([media.entityId,media.url,media.role,media.learningExemplar]);}
  const definitions=properties(b);
  const keys=task.intervalExercise?.kind==='bands'||task.contextual?new Set(task.items.map(i=>factFor(b,i).key)):new Set([task.recipe.answerKey]);
  for(const key of keys){const p=definitions.find(p=>p.id===key);if(p){if(task.intervalExercise?.kind==='bands'&&(!p.learnable||p.learning?.rangeBands==='off'||p.learning?.match==='off'))throw Error('Period property is disabled');revisions[`property:${p.id}`]=version([p.valueKind,p.cardinality,p.learnable,p.learning,p.promptTemplates,p.inverse]);if(task.intervalExercise?.kind==='bands'&&task.intervalExercise.interaction==='quiz')revisions[`property-label:${p.id}`]=version([p.name,p.shortName]);}}
  const goals:LearningGoal[]=[],supportGoals:LearningGoal[]=[];
  const goalFor=(i:Item)=>i.dateEdge==='start'?periodStartGoal(b,factFor(b,i),skill):i.factId?associationGoal(b,factFor(b,i),skill,task.recipe.direction??'forward'):identityGoal(b,i.entityId,skill);
  const isSupport=(item:Item)=>task.contextual?.supportTargetIds.includes(item.targetId)||(task.intervalExercise?.kind==='bands'&&task.intervalExercise.scale.bands.some(b=>b.id===item.answerId&&b.support));
  let response:TaskContract['response'],actionFamily:TaskContract['actionFamily'],practice=!!task.practice||task.recipe.diagnostic;
  if(fmt==='self_check'){response={kind:'practice-view',cards:task.items.map(i=>({entityId:i.entityId,claimKey:i.factId?`${i.dateEdge?'fact-start':'fact'}:${i.factId}`:`entity:${i.entityId}`}))};actionFamily='explore';practice=true;}else if(fmt==='multi_choice'){
    const g=completeSetGoal(b,first.entityId,task.recipe.answerKey),rows=b.facts.filter(f=>f.entityId===first.entityId&&f.key===task.recipe.answerKey&&!f.archived);
    const expected=[...new Set(rows.map(f=>f.valueEntityId!))].sort();
    if(!task.answerSet||version([...task.answerSet].sort())!==version(expected))throw Error('A partial set cannot be presented as all values');
    for(const f of rows)revisions[`fact:${f.id}`]=factRevision(b,f);
    revisions[`set:${first.entityId}:${task.recipe.answerKey}`]=g.revision;
    goals.push(g);response={kind:'set',goalId:g.id,options:task.options.map(o=>o.id),expected,complete:true};actionFamily='select-set';
  }else if(fmt==='sort'){
    if(task.items.some(i=>!Number.isFinite(i.year))||new Set(task.items.map(i=>i.year)).size!==task.items.length)throw Error('Order is not strict');
    for(const item of task.items)if(item.ordering){const rows=b.facts.filter(f=>f.entityId===item.entityId&&f.key===task.recipe.answerKey&&!f.archived),current=orderingValues(rows),p=definitions.find(p=>p.id===task.recipe.answerKey);if(!current||p?.learning?.sort==='off'||!p?.learnable||current.kind!==p.valueKind||p.cardinality==='one'&&new Set(rows.map(factValue)).size>1||JSON.stringify(current)!==JSON.stringify(item.ordering)||item.year!==current.min||item.answer!==current.label)throw Error('Ordering values changed or are disabled');for(const f of rows)revisions[`fact:${f.id}`]=factRevision(b,f);}
    if(task.items.some((item,n)=>task.items.slice(n+1).some(other=>!compatibleOrder(item,other))))throw Error('Ordering values overlap');
    if(task.contextual){for(const item of task.items){const g=goalFor(item);(task.contextual.supportTargetIds.includes(item.targetId)?supportGoals:goals).push(g);}}
    response={kind:'order',grading:'position',direction:'bottom-up',entities:task.items.map(i=>i.entityId),expected:[...task.items].sort((a,c)=>c.year!-a.year!).map(i=>i.entityId),relations:[],...(task.contextual?{contextBindings:task.items.filter(i=>!task.contextual!.supportTargetIds.includes(i.targetId)).map(i=>({entityId:i.entityId,goalId:goalFor(i).id}))}:{})};actionFamily='order';practice=!task.contextual||!!task.practice;
  }else if(fmt==='missing'){
    response={kind:'practice-choice',options:task.options.map(o=>o.id),expected:discreteAnswer(task)};actionFamily='select';practice=true;
  }else if(fmt==='timeline'){
    if(!task.timeline||!Number.isFinite(first.year))throw Error('Timeline is missing');
    response={kind:'practice-number',expected:first.year!,tolerance:15,min:task.timeline.min,max:task.timeline.max};actionFamily='place-date';practice=true;
  }else if(fmt==='recall_reveal'){
    if(task.items.length!==1)throw Error('Grouped self report is unsupported');const g=goalFor(first);goals.push(g);response={kind:'self-report',goalId:g.id};actionFamily='recall';
  }else if((fmt==='match'||fmt==='categorize')&&task.items.length>1){
    for(const item of task.items){const g=goalFor(item);(isSupport(item)?supportGoals:goals).push(g);}
    response={kind:'mapping',bindings:task.items.map(i=>({responseKey:matchingResponseKey(task,i),goalId:goalFor(i).id,expected:i.answerId,...(isSupport(i)?{support:true}:{})})),options:task.options.map(o=>o.id),bijective:fmt==='match',...(fmt==='match'&&task.options.length>task.items.length?{exhaustive:false}:{})};actionFamily=fmt==='match'?'match':'categorize';
  }else{
    const g=goalFor(first);goals.push(g);response={kind:'choice',goalId:g.id,options:task.options.map(o=>o.id),expected:first.answerId};actionFamily='select';
  }
  for(const g of goals)revisions[g.semanticKey]=g.revision;
  const shownClaims:Claim[]=[];
  // The feed shows a text cue unless it displays an image or a sorting/missing cue.
  if(fmt==='self_check')task.items.filter(i=>task.recipe.cue!=='image'||!i.image).forEach(i=>shownClaims.push(addClaim(claimForName(b,i.entityId))));
  else if(fmt==='sort')task.items.filter(i=>task.recipe.cue!=='image'||!i.image).forEach(i=>shownClaims.push(addClaim(claimForName(b,i.entityId))));
  else if(fmt==='missing')task.sequence?.filter(i=>!!i).forEach(i=>shownClaims.push(addClaim(claimForName(b,i!.entityId))));
 else if((fmt==='match'||fmt==='categorize')&&task.items.length>1){
   for(const item of task.items)if(task.recipe.cue==='name'||!item.image)shownClaims.push(addClaim(claimForName(b,item.entityId)));
 }
 else if(task.recipe.direction!=='reverse'&&(task.recipe.cue==='name'||!first.image)){const claim=claimForName(b,first.entityId);if(task.recipe.answerKey==='identity'&&task.recipe.answerPresentation==='image')claim.revealsGoalIds=[];shownClaims.push(addClaim(claim));}
  // Custom prompts sometimes interpolate the subject even with an image cue.
  if(task.recipe.cue==='image'&&task.recipe.answerKey!=='identity'&&task.recipe.prompt?.includes(first.name))shownClaims.push(addClaim(claimForName(b,first.entityId)));
  const feedbackClaims:Claim[]=[];
    if(fmt!=='missing'&&task.contextual?.kind!=='boundary')for(const item of task.items){
    if(fmt==='sort'&&item.ordering){for(const id of item.ordering.factIds){const f=b.facts.find(f=>f.id===id)!;feedbackClaims.push(addClaim({...claimForFact(b,f),when:'order-complete'}));}continue;}
    if(item.factId){
      const fact=factFor(b,item),claim=item.dateEdge==='start'?claimForStart(b,fact):claimForFact(b,fact);
      // Ordering reveals years only after the player completes the screen.
      if(fmt==='sort'||fmt==='timeline'){
        if(!item.dateEdge&&fact.valueKind==='date'&&fact.datePrecision&&fact.datePrecision!=='year')claim.revealsGoalIds=[];
        if(fmt==='sort')claim.when='order-complete';
      }
      feedbackClaims.push(addClaim(claim));
    }else feedbackClaims.push(addClaim(claimForName(b,item.entityId)));
  }
  if(fmt==='multi_choice')feedbackClaims.push({key:`set:${first.entityId}:${task.recipe.answerKey}`,revision:goals[0].revision,revealsGoalIds:[goals[0].id]});
  // The detail panel renders the source object's name before submission.
  const hintClaims=[addClaim({...claimForName(b,first.entityId),key:`details:${first.entityId}`,...(task.recipe.direction==='reverse'?{revealsGoalIds:goals.map(g=>g.id)}:{})})];
  hintClaims.push({key:'source',revision:version(Object.values(revisions).sort()),revealsGoalIds:goals.map(g=>g.id)});
  if(fmt==='recall_reveal')hintClaims.push({key:'early-answer',revision:goals[0].revision,revealsGoalIds:[goals[0].id]});
  const visibleEntities=[...new Set([...task.items.map(i=>i.entityId),...task.options.filter(o=>b.entities.some(e=>e.id===o.id)).map(o=>o.id)])];
  for(const id of visibleEntities)revisions[`entity:${id}`]=entityRevision(b,id);
  if(task.contextual){for(const item of task.items){const f=factFor(b,item),number=task.contextual.kind==='order'&&f.valueKind==='number'&&Number.isFinite(f.valueNumber);if(number?item.year!==f.valueNumber:f.valueKind!=='date'||(item.dateEdge==='start'?!periodStart(b,f):f.datePrecision!=='year')||item.year!==dateYear(f))throw Error('Context requires current exact ordering data');if(task.contextual.kind==='boundary'&&(!Number.isFinite(task.contextual.threshold)||item.answerId!==(item.year!<task.contextual.threshold!?'before':'after')))throw Error('Invalid boundary');}}
  if(task.intervalExercise){
    for(const item of task.items){const f=factFor(b,item),range=yearInterval(f);if(!range||task.recipe.direction==='reverse')throw Error('Interval requires exact year bounds');
      if(task.intervalExercise.kind==='endpoint'&&(task.items.length!==1||item.answerId!==formatHistoricalYear(range[task.intervalExercise.edge])||JSON.stringify(item.interval)!==JSON.stringify(range)))throw Error('Incorrect endpoint answer');
    }
    if(task.intervalExercise.kind==='bands'){
     const scale=task.intervalExercise.scale;if(task.recipe.format!=='match'||task.items.length!==scale.bands.length||task.items.length<3||task.items.length>5||scale.min>=scale.max||!Number.isFinite(scale.min)||!Number.isFinite(scale.max))throw Error('Invalid interval scale');
     for(const item of task.items){const band=scale.bands.find(b=>b.id===item.answerId),r=yearInterval(factFor(b,item))!;if(!band||band.start!==r.start||band.end!==r.end||band.start<scale.min||band.end+1>scale.max)throw Error('Stale interval band');if(band.support)shownClaims.push(addClaim(claimForFact(b,factFor(b,item))));}
    }
    if(task.intervalExercise.kind==='endpoint')shownClaims.push(addClaim(claimForFact(b,factFor(b,first))));
  }
  const contract:TaskContract={...(task.intervalExercise?{intervalEvidence:task.intervalExercise.kind==='endpoint'?{kind:'endpoint' as const,edge:task.intervalExercise.edge}:{kind:'bands' as const}}:{}),learningRecall:task.learningRecall,id:task.id,primaryGoals:goals,supportGoalIds:supportGoals.map(g=>g.id),actionFamily,visibleEntities,...(task.contextual?{contextual:task.contextual}:{}),
    shownClaims:[...new Map(shownClaims.map(c=>[c.key,c])).values()],hintClaims,feedbackClaims,
    contentRevisions:revisions,response,practice,...(task.reason==='game'?{game:true}:{}),...(task.intent?{intent:task.intent,repairEpisodeIds:task.repairEpisodeIds}:{})};
  validateContract(contract);return contract;
}
/** Re-read dependencies from the current graph; absent or invalidated data is a new revision. */
export function taskContentRevisions(b:Bundle, task:Task, original:TaskContract):Record<string,string>{
  try{return compileTaskContract(b,task).contentRevisions;}catch{return Object.fromEntries(Object.keys(original.contentRevisions).map(k=>[k,'unavailable']));}
}
export function contractAnswer(task:Task,answer:unknown):unknown{
  if(task.recipe.format==='timeline')return (answer as Record<string,unknown>)?.[task.items[0].entityId];
  return answer;
}

export function compileIntroContract(b:Bundle,intro:{introId?:string;entityId:string;unitIds:string[];newProperty:boolean},sessionId:string):TaskContract{
  const shownClaims:Claim[]=[claimForName(b,intro.entityId)];
  const rows=b.facts.filter(f=>f.entityId===intro.entityId&&trusted(f));
  const definitions=new Map(properties(b).map(p=>[p.id,p]));
  const visible=rows.filter(f=>intro.unitIds.some(id=>id.startsWith(`ku:fact:${f.id}:`))||!intro.newProperty&&(f.learnable===false||definitions.get(f.key)?.learnable===false));
  for(const f of visible){
    const claim=claimForFact(b,f);
    // Year ranges are displayed in full by ObjectIntroCard's shared formatter.
    if(f.valueKind==='date'&&f.datePrecision!=='year'&&!yearInterval(f))claim.revealsGoalIds=[];
    shownClaims.push(claim);
  }
  for(const propertyId of new Set(visible.map(f=>f.key))){
    const all=rows.filter(f=>f.key===propertyId);
    if(all.length&&all.every(f=>visible.includes(f)&&f.completeSet&&f.valueKind==='entity'&&f.learnable!==false)){
      const g=completeSetGoal(b,intro.entityId,propertyId);
      shownClaims.push({key:`set:${intro.entityId}:${propertyId}`,revision:g.revision,revealsGoalIds:[g.id]});
    }
  }
  const contentRevisions=Object.fromEntries(shownClaims.map(c=>[c.key,c.revision]));
  return {id:`intro:${sessionId}:${intro.entityId}:${intro.introId??JSON.stringify([...intro.unitIds].sort())}`,primaryGoals:[],supportGoalIds:[],
    actionFamily:'select',visibleEntities:[intro.entityId],shownClaims,hintClaims:[],feedbackClaims:[],contentRevisions,
    response:{kind:'practice-choice',options:['next','leave'],expected:'next'},practice:true};
}
