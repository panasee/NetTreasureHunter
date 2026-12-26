const test = require('node:test');
const assert = require('node:assert/strict');
const {validate,merge,daily,serial,marked,toggleMark,recommend}=require('../src/site/library.js');
const cards = require('../data/catalog/resources.json');
const {Trail} = require('../src/site/atlas.js');

test('折返后改道不保留旧前进项，重复到访与新起点分别处理',()=>{
 const t=new Trail();
 t.start('a');t.follow('b');t.follow('c');
 t.jump(1);assert.equal(t.current,'b');
 t.jump(2);assert.equal(t.current,'c');
 t.jump(1);t.follow('d');t.follow('d');
 assert.deepEqual(t.steps,['a','b','d']);
 t.follow('a');assert.equal(t.index,3);
 t.start('b');assert.deepEqual(t.steps,['b']);
 for(const i of [-1,1,0.1,NaN]) assert.throws(()=>t.jump(i));
});

test('每日三条不同路线，整轮无遗漏',()=>{
 const seen=new Set();
 for(let day=0;day<cards.length;day++){
   const items=daily(cards,day);
   assert.equal(items.length,3);
   assert.equal(new Set(items.map(r=>r.route)).size,3);
   assert.deepEqual(daily(cards,day),items);
   items.forEach(r=>seen.add(r.id));
 }
 assert.equal(seen.size,cards.length);
});
test('导出后重读与重复合并',()=>{
 const id=cards[0].id;
 const a={[id]:{saved:true,visits:[100,120]}};
 const b={[id]:{saved:false,visits:[90,120]}};
 const restored=validate(JSON.parse(serial(a)));
 assert.deepEqual(a,restored);
 assert.deepEqual(merge(b,restored)[id],{saved:true,visits:[90,100,120]});
 assert.deepEqual(merge(a,a),a);
});
test('损坏的备份不能合并',()=>{
 for(const bad of [null,{}, {version:1,items:[]},{version:1,items:{x:{}}},{version:1,items:{[cards[0].id]:{visits:['x'],saved:false}}}])
   assert.throws(()=>validate(bad));
});

const record=k=>cards.find(r=>r.record===k);
const blank={saved:false,visits:[]};
const epoch=new Date(2026,11,26,12).getTime();
const first=Date.UTC(2026,11,26)/86400000;
const mark=(key,item=blank)=>toggleMark(item,key,epoch);

test('语言切换只翻译每日推荐的理由，保留反馈、顺序与推荐结果',()=>{
 const terms=require('../data/catalog/terms.en.json');
 const entries=require('../data/catalog/entries.en.json');
 const translated=cards.map(card=>({...card,...entries[card.id]}));
 const seed=cards.find(card=>card.name==='Downpour');
 const library={[seed.id]:mark('again')};
 for(let day=first;day<first+7;day++){
   const zh=recommend(cards,library,day,true);
   const en=recommend(translated,library,day,true,terms);
   assert.deepEqual(en.map(p=>p.card.id),zh.map(p=>p.card.id));
   for(const {why} of en)assert.doesNotMatch(why,/undefined|按日轮换|你标了|自由探索|换条路线/);
   if(day===first)assert.ok(en.some(p=>p.why.includes(entries[seed.id].title)));
 }
});

test('旧版收藏足迹升级，标记与撤销按操作时间独立合并',()=>{
 const id=cards[0].id;
 const old={version:1,items:{[id]:{saved:true,visits:[101]}}};
 const original=validate(old);
 const a={[id]:mark('later',mark('surprise',original[id]))};
 const b={[id]:mark('surprise',mark('again',a[id]))};
 const exported=JSON.parse(serial(b,false));
 assert.equal(exported.version,2);
 assert.equal(exported.personalized,false);
 assert.deepEqual(validate(exported),b);
 for(const combined of [merge(a,b),merge(b,a),merge(b,original),merge(original,b)]){
   assert.equal(marked(combined[id],'surprise'),false);
   assert.equal(marked(combined[id],'again'),true);
   assert.equal(marked(combined[id],'later'),true);
   assert.equal(combined[id].saved,true);
   assert.deepEqual(combined[id].visits,[101]);
 }
 assert.deepEqual(original[id],{saved:true,visits:[101]});
});

test('拒绝来历不明的标记、错误类型和无法递增的时间',()=>{
 const id=cards[0].id;
 const data=marks=>({version:2,personalized:true,items:{[id]:{...blank,marks}}});
 for(const marks of [null,[],{like:{at:32,on:true}},{again:{on:1,at:23}},
   {known:{on:true,at:0}},{hidden:{on:true,at:8640000000000000}}])assert.throws(()=>validate(data(marks)));
 assert.throws(()=>validate({...data({}),personalized:'false'}));
 assert.throws(()=>validate({...data({}),version:1}));
});

test('只凭明确反馈排序，关闭后回到原先轮换，隐藏始终有效',()=>{
 const id=record('round2:19').id;
 const base=daily(cards,first);
 const silent={[id]:mark('later',{saved:true,visits:[epoch]})};
 const picks=(items,on)=>recommend(cards,items,first,on).map(p=>p.card);
 assert.deepEqual(picks(silent,true),base);
 assert.deepEqual(picks({[id]:mark('again')},false),base);
 assert.ok(!picks({[base[0].id]:mark('known')},true).includes(base[0]));
 const excluded=Object.fromEntries(cards.map(r=>[r.id,mark('hidden',mark('again'))]));
 for(const on of [true,false]){
   assert.deepEqual(picks(excluded,on),[]);
   assert.ok(!picks({[base[0].id]:mark('hidden')},on).includes(base[0]));
 }
 assert.equal(picks({[id]:mark('surprise')},true).length,3);
});

test('来源优先于标签，显式联想不充当来源',()=>{
 const seed=record('trail_art:3');
 const result=recommend(cards,{[seed.id]:mark('again')},first,true);
 assert.equal(result[0].card.record,'trail_art:2');
 assert.match(result[0].why,/同刊作品/);
 assert.ok(result.some(item=>item.why.includes('自由探索')));
 assert.equal(recommend([seed],{[seed.id]:mark('known')},first,true).length,1);
 assert.equal(recommend(cards.slice(0,2),{[cards[0].id]:mark('again')},first,true).length,2);
});

test('全部单项偏好模拟 28 天，每日三路线，每个七天周期不重复',()=>{
 let total=0,least=Infinity,most=0,links=0,boundaries=0;
 for(const seed of cards){
   const library={[seed.id]:mark('again')};
   const counts=new Map();
   let week,previous=[];
   for(let i=0;i<28;i++){
     const set=recommend(cards,library,first+i,true);
     const ids=set.map(p=>p.card.id);
     assert.equal(set.length,3);
     assert.equal(new Set(set.map(p=>p.card.route)).size,3);
     assert.ok(!ids.includes(seed.id));
     if(i%7===0){
       week=new Set();
       if(ids.some(x=>previous.includes(x)))boundaries++;
     }
     previous=ids;
     for(const {card,why} of set){
       assert.ok(!week.has(card.id));
       week.add(card.id);
       counts.set(card.id,(counts.get(card.id)||0)+1);
       if(why.includes('你标了'))links++;
     }
   }
   total+=counts.size;
   least=Math.min(least,counts.size);
   most=Math.max(most,...counts.values());
 }
 console.log({profiles:cards.length,meanCoverage:total/cards.length,least,most,links,boundaries});
 assert.equal(boundaries,0);
});
