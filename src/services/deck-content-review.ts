import type {Bundle,Deck,Entity,Fact,Media,PropertyDefinition} from '../lib/engi/types';
import {entityTypes,properties,textValue} from '../lib/engi/knowledge/properties';
import {questionPrompt,QUESTION_TEMPLATES} from '../lib/engi/questions/question-templates';
import {periodStart} from '../lib/engi/questions/period-start';
import {yearInterval} from '../lib/engi/questions/date-interval';
import {formatHistoricalYear} from '../lib/engi/historical-date';

export type ReviewFact={fact:Fact;label:string;value:string;image?:Media};
export type ReviewObject={entity:Entity;member:boolean;typeLabel:string;facts:ReviewFact[];images:Media[];number:number};
export type ReviewQuestion={id:string;number:number;propertyId:string;label:string;kind:string;prompt:string;template:string;custom:boolean;enabled:boolean;object:ReviewObject;cue:string;answer:string;cueImage?:Media;answerImage?:Media};
export type ReviewSourceScope={factIds:readonly string[];mediaIds:readonly string[]};

/** Read-only inspection, independent of scheduling and random question composition. */
export function buildDeckContentReview(bundle:Bundle,deck:Deck,fieldChoices?:ReadonlyMap<string,boolean>,sourceEntityIds:readonly string[]=[],sourceScope?:ReviewSourceScope){
 const entities=new Map(bundle.entities.filter(e=>!e.archived&&!e.mergedInto).map(e=>[e.id,e]));
 const definitions=new Map(properties(bundle).map(p=>[p.id,p]));
 const types=new Map(entityTypes(bundle).map(t=>[t.id,t.name]));
 const members=new Set(bundle.deckMembers?.filter(m=>m.deckId===deck.id&&!m.archived).map(m=>m.entityId));
 const factsByEntity=new Map<string,Fact[]>(),imagesByEntity=new Map<string,Media[]>();
 const sourceFacts=sourceScope?new Set(sourceScope.factIds):undefined,sourceMedia=sourceScope?new Set(sourceScope.mediaIds):undefined;
 const media=new Map(bundle.media.filter(m=>!m.archived&&(!sourceMedia||sourceMedia.has(m.id))).map(m=>[m.id,m]));
 for(const fact of bundle.facts.filter(f=>!f.archived&&(!sourceFacts||sourceFacts.has(f.id)))){
  const rows=factsByEntity.get(fact.entityId)??[];rows.push(fact);factsByEntity.set(fact.entityId,rows);
 }
 for(const image of media.values()){
  const rows=imagesByEntity.get(image.entityId)??[];rows.push(image);imagesByEntity.set(image.entityId,rows);
 }
 const included=new Set([...members,...sourceEntityIds]),queue=[...included];
 for(let i=0;i<queue.length;i++)for(const fact of factsByEntity.get(queue[i])??[]){
  if(fact.valueKind==='entity'&&fact.valueEntityId&&entities.has(fact.valueEntityId)&&!included.has(fact.valueEntityId)){
   included.add(fact.valueEntityId);queue.push(fact.valueEntityId);
  }
 }
 const objects:ReviewObject[]=[...included].flatMap(id=>{
  const entity=entities.get(id);if(!entity)return [];
  return [{entity,member:members.has(id),typeLabel:types.get(entity.type)??entity.type,number:0,
   images:imagesByEntity.get(id)??[],facts:(factsByEntity.get(id)??[]).map(fact=>({fact,label:definitions.get(fact.key)?.name??fact.key,value:fact.valueKind==='entity'?entities.get(fact.valueEntityId??'')?.name??'Объект недоступен':textValue(fact,bundle)+(fact.valueKind==='number'&&fact.unit?' '+fact.unit:''),image:media.get(fact.valueMediaId??'')}))}];
 }).sort((a,b)=>Number(b.member)-Number(a.member)||a.typeLabel.localeCompare(b.typeLabel,'ru')||a.entity.name.localeCompare(b.entity.name,'ru')||a.entity.id.localeCompare(b.entity.id));
 objects.forEach((o,i)=>o.number=i+1);
 const questions:ReviewQuestion[]=[],seen=new Set<string>();
 function add(object:ReviewObject,propertyId:string,label:string,kind:string,template:string,prompt:string,custom:boolean,enabled:boolean,cue:string,answer:string,cueImage?:Media,answerImage?:Media){
  const defaultChoice=propertyId==='identity'?deck.learning.imageRecognition:!deck.learning.propertyIds||deck.learning.propertyIds.includes(propertyId);
  enabled=enabled&&object.member&&(fieldChoices?.get(JSON.stringify([object.entity.type,propertyId==='identity'?'__imageRecognition__':propertyId]))??defaultChoice);
  const id=JSON.stringify([object.entity.type,propertyId,kind]);
  if(seen.has(id)){
   const previous=questions.find(q=>q.id===id)!;
   if(enabled&&!previous.enabled)Object.assign(previous,{template,prompt,custom,enabled,object,cue,answer,cueImage,answerImage});
   return;
  }
  seen.add(id);questions.push({id,number:questions.length+1,propertyId,label,kind,template,prompt,custom,enabled,object,cue,answer,cueImage,answerImage});
 }
 for(const object of objects){
  const name=object.entity.name;
  const primary=object.images.find(m=>m.role!=='property'&&m.primary)??object.images.find(m=>m.role!=='property');
  if(primary){
   add(object,'identity','Узнавание по изображению','Изображение → название','Кто или что на изображении?','Кто или что на изображении?',false,true,'Изображение',name,primary);
   add(object,'identity','Узнавание по изображению','Название → изображение','Выберите подходящее изображение.','Выберите подходящее изображение.',false,true,name,'Изображение',undefined,primary);
  }
  for(const row of object.facts){
   const p=definitions.get(row.fact.key);if(!p)continue;
   const active=p.learnable&&row.fact.learnable!==false&&!deck.learning.excludedFactIds?.includes(row.fact.id);
   const addField=(kind:string,template:string,prompt:string,custom:boolean,formatAllowed:boolean,cue=name,answer=row.value,cueImage?:Media,answerImage?:Media)=>{
    // Pack-disabled formats are not questions offered by this field. Personal
    // property exclusions still keep the actual wording available for inspection.
    if(!formatAllowed)return;
    add(object,p.id,p.name,kind,template,prompt,custom,active,cue,answer,cueImage,answerImage);
   };
   const raw=(key:keyof NonNullable<PropertyDefinition['promptTemplates']>)=>p.promptTemplates?.[key]?.trim()||QUESTION_TEMPLATES[p.id]?.[key]||'';
   const forward=questionPrompt(p,name,'choice');
   if(p.valueKind==='image'){
    const prompt=p.promptTemplates?.forward&&!p.promptTemplates.forward.includes('{subject}')?p.promptTemplates.forward:`Какому объекту принадлежит ${p.name.toLowerCase()}?`;
    addField('Изображение свойства → объект',prompt,prompt,!!p.promptTemplates?.forward,p.learning?.forward!==false,'Изображение',name,row.image);
    const imagePrompt=`Выберите ${p.name.toLowerCase()} для: ${name}`;
    addField('Объект → изображение свойства',imagePrompt,imagePrompt,false,p.learning?.forward!==false,name,'Изображение',undefined,row.image);
   }else{
    addField('Объект → свойство',raw('forward')||forward,forward,!!p.promptTemplates?.forward,p.learning?.forward!==false, name,row.value,undefined,row.image);
    if(p.valueKind!=='boolean')addField('Свойство → объект',raw('reverse')||questionPrompt(p,name,'choice','reverse'),questionPrompt(p,row.value,'choice','reverse'),!!p.promptTemplates?.reverse,p.learning?.reverse!==false,row.value,name,row.image);
   }
   if(p.valueKind==='date'||p.valueKind==='number'){
    const range=yearInterval(row.fact);
    if(!range)for(const format of ['sort','timeline','missing'] as const){
     if(p.valueKind==='number'&&format!=='sort'||format!=='sort'&&p.learning?.forward===false)continue;
     const prompt=questionPrompt(p,name,format),key=format==='missing'?undefined:format;
     addField(format==='sort'?'Хронология':format==='timeline'?'Год на шкале':'Пропуск в последовательности',key?raw(key)||prompt:prompt,prompt,!!(key&&p.promptTemplates?.[key]),p.learning?.[format]!=='off');
    }
    if(range){
     for(const edge of ['start','end'] as const){
      const key=edge==='start'?'rangeStart':'rangeEnd',template=p.promptTemplates?.[key]??(edge==='start'?'Когда начался этот период?':'Когда закончился этот период?');
      addField(edge==='start'?'Граница периода — начало':'Граница периода — конец',template,template.replace(/\{subject\}/g,()=>name),!!p.promptTemplates?.[key],p.learning?.forward!==false&&p.learning?.rangeBoundary!=='off'&&p.learning?.choice!=='off',name,formatHistoricalYear(range[edge]));
     }
     addField('Полосы периодов','Какой это период?','Какой это период?',false,p.learning?.forward!==false&&p.learning?.choice!=='off'&&p.learning?.rangeBands!=='off'&&p.learning?.match!=='off',row.value,name);
     const start=periodStart(bundle,row.fact);
     if(start){
      const template=start.question??p.promptTemplates?.rangeStart??`В каком году: ${start.name}?`;
      addField('Начало периода',template,template.replace(/\{subject\}/g,()=>name),!!(start.question??p.promptTemplates?.rangeStart),p.learning?.choice!=='off'||p.learning?.recallReveal!=='off',name,formatHistoricalYear(start.year));
      const prompt=questionPrompt(p,name,'sort');
      addField('Хронология начал периодов',raw('sort')||prompt,prompt,!!p.promptTemplates?.sort,start.sort!=='off',name,formatHistoricalYear(start.year));
     }
    }
   }
  }
 }
 return {objects,questions};
}
