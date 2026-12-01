import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root=fileURLToPath(new URL('..',import.meta.url));
const {events}=JSON.parse(await readFile(resolve(root,'examples/century-world-expansion/events.json'),'utf8'));
const roman={12:'XII',13:'XIII',14:'XIV',15:'XV',16:'XVI',17:'XVII',18:'XVIII',19:'XIX'};
for(let century=12;century<=19;century++){
 const folder=century===12?'century12-world-history':`century${century}-europe`,file=resolve(root,'examples',folder,'bundle.json'),p=JSON.parse(await readFile(file,'utf8'));
 const selected=events.filter(e=>e.centuries.includes(century));
 for(const event of selected){
  const approximate=!Array.isArray(event.date)&&typeof event.date==='object',property=Array.isArray(event.date)?'Период события':'Год события';
  if(!p.properties.some(p=>p.name===property)||event.significance&&!p.properties.some(p=>p.name==='Историческое значение'))throw Error('Declare the existing generic property first: '+event.name);
  const source={kind:'url',name:event.article,url:event.sourceUrl??'https://en.wikipedia.org/wiki/'+encodeURIComponent(event.article.replaceAll(' ','_'))};
  const facts=[{property,value:Array.isArray(event.date)?{start:event.date[0],end:event.date[1]}:event.date,source,verification:'verified',...(approximate?{learnable:false}:{})}];
  if(event.significance)facts.push({property:'Историческое значение',value:event.significance,source,verification:'verified'});
  const entity={name:event.name,type:'Событие',aliases:[],description:event.description.trim(),tags:[...event.centuries.map(c=>roman[c]+' век'),'Всемирная история',event.region],facts,images:[]};
  const existing=p.entities.find(e=>e.type===entity.type&&e.name===entity.name);
  if(existing&&JSON.stringify(existing)!==JSON.stringify(entity))throw Error('Existing event differs; review it before replacing: '+entity.name);
  if(!existing)p.entities.push(entity);
  if(!p.deck.members.some(e=>e.type===entity.type&&e.name===entity.name))p.deck.members.push({name:entity.name,type:entity.type});
 }
 const note='Дополнение: ключевые события Азии, Африки и Америки; европейская основа сохранена. Российский раздел не расширен.';
 if(!p.description.includes(note))p.description+=' '+note;
 if(!p.deck.description.includes(note))p.deck.description+=' '+note;
 if(century===12)p.name=p.name.replace('(v20,','(v21,');
 await writeFile(file,JSON.stringify(p,null,2)+'\n');
 console.log(JSON.stringify({century,added:selected.length,entities:p.entities.length,members:p.deck.members.length}));
}
