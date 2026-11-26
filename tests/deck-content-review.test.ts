import test from 'node:test';
import assert from 'node:assert/strict';
import type {Bundle,Deck} from '../src/lib/engi/types';
import {buildDeckContentReview} from '../src/services/deck-content-review';

test('shared entities do not leak facts, questions, images or linked objects from another pack',()=>{
 const deck:Deck={id:'presidents',name:'Президенты',learning:{imageRecognition:true}};
 const bundle:Bundle={entities:[{id:'lincoln',name:'Авраам Линкольн',type:'person',aliases:[],externalIds:{}},{id:'usa',name:'США',type:'country',aliases:[],externalIds:{}}],facts:[
  {id:'own',entityId:'lincoln',key:'presidency',valueKind:'date',dateStart:'1861-01-01',dateEnd:'1865-12-31',datePrecision:'range',source:{name:'test'},verification:'verified'},
  {id:'foreign',entityId:'lincoln',key:'rulingCountry',valueKind:'entity',valueEntityId:'usa',source:{name:'test'},verification:'verified'},
 ],properties:[{id:'presidency',name:'Президентство',valueKind:'date',cardinality:'one',learnable:true,promptTemplates:{forward:'Годы президентства?'}},{id:'rulingCountry',name:'Государство правления',valueKind:'entity',cardinality:'one',learnable:true}],media:[{id:'foreignImage',entityId:'lincoln',role:'portrait',url:'foreign.jpg',license:'CC0'}],tags:[],entityTags:[],missing:[],unresolved:[],deckMembers:[{deckId:deck.id,entityId:'lincoln'}]};
 const review=buildDeckContentReview(bundle,deck,undefined,['lincoln'],{factIds:['own'],mediaIds:[]});
 assert.deepEqual(review.objects.map(o=>o.entity.id),['lincoln']);
 assert.deepEqual(review.objects[0].facts.map(f=>f.fact.id),['own']);
 assert.equal(review.objects[0].images.length,0);
 assert(review.questions.every(q=>q.propertyId==='presidency'));
});

test('deck review includes members and linked references without unrelated objects or archived facts',()=>{
 const deck:Deck={id:'d',name:'История',learning:{imageRecognition:true}};
 const bundle:Bundle={entities:['a','b','other'].map(id=>({id,type:'person',name:id,aliases:[],externalIds:{}})),facts:[
  {id:'f',entityId:'a',key:'period',valueKind:'date',dateStart:'1100-01-01',dateEnd:'1150-12-31',datePrecision:'range',source:{name:'test'},verification:'verified'},
  {id:'r',entityId:'a',key:'author',valueKind:'entity',valueEntityId:'b',source:{name:'test'},verification:'verified'},
  {id:'old',entityId:'a',key:'author',valueKind:'text',valueText:'old',archived:true,source:{name:'test'},verification:'verified'},
 ],properties:[{id:'period',name:'Правление',valueKind:'date',cardinality:'one',learnable:true,promptTemplates:{forward:'Когда правил {subject}?',reverse:'Кто правил в эти годы?'},learning:{reverse:false,periodStart:{name:'Начало правления',question:'Когда начал править {subject}?'}}}],media:[],tags:[],entityTags:[],missing:[],unresolved:[],decks:[deck],deckMembers:[{deckId:'d',entityId:'a'}]};
 const before=JSON.stringify(bundle),review=buildDeckContentReview(bundle,deck);
 assert.deepEqual(review.objects.map(o=>o.entity.id),['a','b']);
 assert.equal(review.objects[1].member,false);
 assert.equal(review.objects[0].facts.length,2);
 assert(review.questions.some(q=>q.prompt==='Когда правил a?'));
 assert(!review.questions.some(q=>q.prompt==='Кто правил в эти годы?'));
 assert(review.questions.some(q=>q.prompt==='Когда начал править a?'&&q.answer==='1100'));
 assert.equal(JSON.stringify(bundle),before);
 const disabled=buildDeckContentReview(bundle,deck,new Map([[JSON.stringify(['person','period']),false]]));
 assert(disabled.questions.filter(q=>q.propertyId==='period').every(q=>!q.enabled));
 deck.learning.propertyIds=[];
 const personalOn=buildDeckContentReview(bundle,deck,new Map([[JSON.stringify(['person','period']),true]]),['other']);
 assert(personalOn.questions.some(q=>q.propertyId==='period'&&q.enabled));
 assert(personalOn.objects.some(o=>o.entity.id==='other'&&!o.member));
 deck.learning.propertyIds=undefined;
 bundle.entities.push({id:'a2',type:'person',name:'a2',aliases:[],externalIds:{}});
 bundle.deckMembers!.push({deckId:'d',entityId:'a2'});
 bundle.facts.push({...bundle.facts[0],id:'f2',entityId:'a2'});
 deck.learning.excludedFactIds=['f'];
 const grouped=buildDeckContentReview(bundle,deck);
 assert(grouped.questions.some(q=>q.kind==='Объект → свойство'&&q.enabled&&q.object.entity.id==='a2'));
});

test('ordering-only properties do not invent disabled direct, reverse, timeline or missing questions',()=>{
 const deck:Deck={id:'d',name:'Президенты',learning:{imageRecognition:true}};
 const bundle:Bundle={entities:[{id:'lincoln',name:'Авраам Линкольн',type:'person',aliases:[],externalIds:{}}],facts:[{id:'f',entityId:'lincoln',key:'firstYear',valueKind:'date',dateStart:'1861-01-01',dateEnd:'1861-12-31',datePrecision:'year',source:{name:'test'},verification:'verified'}],properties:[{id:'firstYear',name:'Год первого вступления в должность президента США — хронология',valueKind:'date',cardinality:'one',learnable:true,promptTemplates:{sort:'По первому вступлению в должность',forward:'Первое вступление?',reverse:'Какой президент?'},learning:{forward:false,reverse:false,choice:'off',recallReveal:'off',match:'off',categorize:'off',timeline:'off',sort:'on',missing:'off'}}],media:[],tags:[],entityTags:[],missing:[],unresolved:[],deckMembers:[{deckId:'d',entityId:'lincoln'}]};
 const review=buildDeckContentReview(bundle,deck);
 assert.deepEqual(review.questions.map(q=>q.kind),['Хронология']);
 assert.equal(review.questions[0].prompt,'По первому вступлению в должность');
 const disabled=buildDeckContentReview(bundle,deck,new Map([[JSON.stringify(['person','firstYear']),false]]));
 assert.equal(disabled.questions.length,1);
 assert.equal(disabled.questions[0].enabled,false);
});

test('review formats BCE and image answers and provides stable question references',()=>{
 const deck:Deck={id:'d',name:'Древность',learning:{imageRecognition:false}};
 const bundle:Bundle={entities:[{id:'e',type:'event',name:'Событие',aliases:[],externalIds:{}}],facts:[{id:'f',entityId:'e',key:'date',valueKind:'date',dateStart:'0044-01-01',dateEnd:'0044-12-31',dateStartEra:'BCE',dateEndEra:'BCE',datePrecision:'year',source:{name:'test'},verification:'verified'},{id:'img',entityId:'e',key:'flag',valueKind:'image',valueMediaId:'m',source:{name:'test'},verification:'verified'}],properties:[{id:'date',name:'Год',valueKind:'date',cardinality:'one',learnable:true},{id:'flag',name:'Флаг',valueKind:'image',cardinality:'one',learnable:true}],media:[{id:'m',entityId:'e',url:'engi-media://hash',role:'property',license:'CC0'}],tags:[],entityTags:[],missing:[],unresolved:[],deckMembers:[{deckId:'d',entityId:'e'}]};
 const review=buildDeckContentReview(bundle,deck);
 assert.equal(review.objects[0].facts[0].value,'44 до н. э.');
 assert.equal(review.objects[0].facts[1].image?.url,'engi-media://hash');
 assert(review.questions.some(q=>q.kind==='Объект → изображение свойства'&&q.answerImage?.id==='m'));
 assert.deepEqual(review.questions.map(q=>q.id),buildDeckContentReview(bundle,deck).questions.map(q=>q.id));
 bundle.properties!.push({id:'weight',name:'Вес',valueKind:'number',cardinality:'one',learnable:true});
 bundle.facts.push({id:'w',entityId:'e',key:'weight',valueKind:'number',valueNumber:10,unit:'кг',source:{name:'test'},verification:'verified'});
 assert(buildDeckContentReview(bundle,deck).questions.some(q=>q.answer==='10 кг'));
});
