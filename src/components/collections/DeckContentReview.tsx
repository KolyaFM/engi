import {useEffect,useMemo,useState} from 'react';
import type {Bundle,Deck} from '../../lib/engi/types';
import {buildDeckContentReview,type ReviewObject,type ReviewQuestion,type ReviewSourceScope} from '../../services/deck-content-review';
import {KnowledgeImage} from '../knowledge/KnowledgeImage';
import './deck-content-review.css';
import {db} from '../../db/engi-db';

const normalize=(value:string)=>value.toLocaleLowerCase('ru').replace(/ё/g,'е');

export function DeckContentReview({bundle,deck,fieldChoices,onBack}:{bundle:Bundle;deck:Deck;fieldChoices:ReadonlyMap<string,boolean>;onBack:()=>void}){
 const [source,setSource]=useState<{entityIds:string[];scope?:ReviewSourceScope}>(),[sourceError,setSourceError]=useState('');
 useEffect(()=>{let alive=true;void db.installedPacks.toArray().then(packs=>{
  const matching=packs.filter(p=>p.deckIds?.includes(deck.id));
  if(alive)setSource({entityIds:[...new Set(matching.flatMap(p=>p.entityIds))],scope:matching.length?{factIds:[...new Set(matching.flatMap(p=>p.factIds))],mediaIds:[...new Set(matching.flatMap(p=>p.mediaIds??[]))]}:undefined});
 }).catch(()=>{if(alive)setSourceError('Не удалось прочитать состав пакета. Закройте просмотр и откройте его снова.');});return()=>{alive=false;};},[deck.id]);
 const review=useMemo(()=>source?buildDeckContentReview(bundle,deck,fieldChoices,source.entityIds,source.scope):{objects:[],questions:[]},[bundle,deck,fieldChoices,source]);
 const [tab,setTab]=useState<'objects'|'questions'>('objects'),[query,setQuery]=useState(''),[type,setType]=useState(''),[open,setOpen]=useState<Set<string>>(new Set()),[status,setStatus]=useState('');
 const types=useMemo(()=>[...new Map(review.objects.map(o=>[o.entity.type,o.typeLabel])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'ru')),[review]);
 const search=normalize(query.trim());
 const objects=review.objects.filter(o=>(!type||o.entity.type===type)&&normalize([o.entity.name,o.entity.summary,...o.facts.flatMap(f=>[f.label,f.value])].join(' ')).includes(search));
 const questions=review.questions.filter(q=>(!type||q.object.entity.type===type)&&normalize([q.label,q.kind,q.prompt,q.template,q.object.entity.name,q.answer].join(' ')).includes(search));
 async function copy(text:string){
  try{await navigator.clipboard.writeText(`Колода: ${deck.name}\nКолода ID: ${deck.id}\n${text}`);setStatus('Скопировано');}
  catch{setStatus('Не удалось скопировать. Можно выделить и скопировать текст вручную.');}
 }
 const objectText=(o:ReviewObject)=>`Объект №${o.number}: ${o.entity.name}\nТип: ${o.typeLabel}\nОбъект ID: ${o.entity.id}\n${o.entity.summary??''}\n${o.facts.map(f=>`${f.label}: ${f.value} [факт ${f.fact.id}, свойство ${f.fact.key}]`).join('\n')}`;
 const questionText=(q:ReviewQuestion)=>`Вопрос №${q.number}: ${q.kind}\nСвойство: ${q.label}\nСвойство ID: ${q.propertyId}\nТип: ${q.object.typeLabel}\nШаблон: ${q.template}\nПример: ${q.object.entity.name}\nВопрос: ${q.prompt}\nОтвет: ${q.answer}\nОбъект ID: ${q.object.entity.id}`;
 return <>
  <div className="review-navigation"><button type="button" onClick={onBack}>← Настройки колоды</button><span role="status">{status}</span></div>
  {sourceError&&<p role="alert">{sourceError}</p>}
  <div className="review-tabs" role="group" aria-label="Содержимое колоды">
   <button type="button" aria-pressed={tab==='objects'} onClick={()=>setTab('objects')}>Объекты <span>{review.objects.length}</span></button>
   <button type="button" aria-pressed={tab==='questions'} onClick={()=>setTab('questions')}>Вопросы <span>{review.questions.length}</span></button>
  </div>
  <div className="review-filters"><input type="search" aria-label="Поиск в содержимом колоды" placeholder="Поиск" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Тип объекта" value={type} onChange={e=>setType(e.target.value)}><option value="">Все типы</option>{types.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
  {source===undefined?<p role="status">{sourceError?'Состав пакета недоступен':'Открываем содержимое…'}</p>:tab==='objects'?<>
   <div className="review-list-tools"><span>Показано {objects.length}</span><button type="button" onClick={()=>setOpen(new Set(objects.map(o=>o.entity.id)))}>Раскрыть все</button><button type="button" onClick={()=>setOpen(new Set())}>Свернуть</button></div>
   <div className="review-list">{objects.map(o=><details className="review-object" key={o.entity.id} open={open.has(o.entity.id)} onToggle={e=>{const expanded=e.currentTarget.open;setOpen(old=>{if(old.has(o.entity.id)===expanded)return old;const next=new Set(old);if(expanded)next.add(o.entity.id);else next.delete(o.entity.id);return next;});}}>
    <summary><span className="review-number">О{o.number}</span><span><strong>{o.entity.name}</strong><small>{o.typeLabel}{!o.member?' · Вне состава колоды':''} · {o.facts.length} фактов</small></span></summary>
    <div className="review-object-content">{o.images.length>0&&<div className="review-images">{o.images.map(m=><figure key={m.id}><KnowledgeImage src={m.url} alt={o.entity.name}/><figcaption>{m.role==='property'?'Изображение свойства':m.primary?'Основное изображение':m.role}</figcaption></figure>)}</div>}
     {o.entity.summary&&<p className="review-description">{o.entity.summary}</p>}
     <dl>{o.facts.map(f=><div className="review-fact" key={f.fact.id}><dt>{f.label}{f.fact.learnable===false&&<small>Справочное</small>}</dt><dd>{f.image?<KnowledgeImage src={f.image.url} alt={f.label}/>:f.value}<button type="button" className="review-copy" aria-label={`Скопировать факт «${f.label}» объекта «${o.entity.name}»`} onClick={()=>void copy(`Объект №${o.number}: ${o.entity.name}\nОбъект ID: ${o.entity.id}\nФакт ID: ${f.fact.id}\nСвойство ID: ${f.fact.key}\n${f.label}: ${f.value}`)}>Копировать</button></dd></div>)}</dl>
     <button type="button" className="review-copy" onClick={()=>void copy(objectText(o))}>Скопировать объект О{o.number}</button>
    </div>
   </details>)}</div>
  </>:<>
   <p className="review-note">Формулировки сгруппированы по типу и свойству. Состав задания зависит от доступных объектов и прогресса.</p>
   <div className="review-list">{questions.map(q=><article className="review-question" key={q.id}>
    <header><span className="review-number">В{q.number}</span><div><strong>{q.label}</strong><small>{q.object.typeLabel} · {q.kind}</small></div></header>
    <div className="review-question-state">{q.custom?'Шаблон колоды':'Общая формулировка'}{!q.enabled?' · Не используется для обучения':''}</div>
    {q.template!==q.prompt&&<p className="review-template">{q.template}</p>}
    <div className="review-example"><span>{q.cueImage?<KnowledgeImage src={q.cueImage.url} alt="Пример задания"/>:q.cue}</span><p>{q.prompt}</p><div className="review-answer"><small>Ответ</small>{q.answerImage?<KnowledgeImage src={q.answerImage.url} alt="Ответ"/>:q.answer}</div></div>
    <button type="button" className="review-copy" onClick={()=>void copy(questionText(q))}>Скопировать вопрос В{q.number}</button>
   </article>)}</div>
  </>}
  {(tab==='objects'?objects:questions).length===0&&<p className="review-empty">Ничего не найдено</p>}
 </>;
}
