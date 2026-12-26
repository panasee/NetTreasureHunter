const flags={known:'早就知道',surprise:'有惊喜',again:'值得再访',later:'稍后体验',hidden:'不感兴趣'};
const englishFlags={known:'Already knew it',surprise:'Surprising',again:'Worth revisiting',later:'Try later',hidden:'Not interested'};
const validTime=t=>Number.isSafeInteger(t)&&t>0&&t<=8640000000000000;
function validate(data,en=false){
 if(![1,2].includes(data?.version)||!data.items||Array.isArray(data.items)||typeof data.items!=='object')throw Error(en?'Invalid backup format':'备份格式不正确');
 if(data.version===2 && typeof data.personalized!=='boolean')throw Error(en?'Invalid personalization setting':'个性化设置格式不正确');
 for(const [id,item] of Object.entries(data.items)){
   if(!/^[a-f0-9]{16}$/.test(id)||!item||typeof item.saved!=='boolean'||!Array.isArray(item.visits)||!item.visits.every(validTime)) throw Error(en?'Invalid record':'记录格式不正确');
   if('marks' in item){
     if(data.version!==2||!item.marks||typeof item.marks!=='object'||Array.isArray(item.marks))throw Error(en?'Invalid marks':'标记格式不正确');
     for(const [key,value] of Object.entries(item.marks)){
       if(!Object.hasOwn(flags,key)||!validTime(value?.at)||!validTime(value.at+1)||typeof value.on!=='boolean')throw Error(en?'Invalid mark value':'标记内容不正确');
     }
   }
 }
 return data.items;
}
const marked=(item,key)=>item?.marks?.[key]?.on===true;
function toggleMark(item,key,now=Date.now(),en=false){
 if(!Object.hasOwn(flags,key))throw Error(en?'Unknown mark':'未知标记');
 const at=Math.max(now,(item.marks?.[key]?.at??0)+1);
 if(!validTime(at)||!validTime(at+1))throw Error(en?'Invalid timestamp. Check your backup.':'标记时间超出范围，请检查备份中的时间。');
 return {...item,marks:{...item.marks,[key]:{on:!marked(item,key),at}}};
}
function daily(items,d){
 if(!items.length)return [];
 const result=[];
 // 每天移动一个起点。每张卡在一轮中一定当一次首选。
 for(let i=0;i<items.length+2&&result.length<3;i++){
   const offset=i<3?Math.floor(i*items.length/3):i-2;
   const r=items[(d+offset)%items.length];
   if(!result.some(x=>x.route===r.route))result.push(r);
 }
 return result;
}
// Select one rotating discovery, one traceable connection and one different route.
// An explicit mark may change today's set. Clicks and bookmarks never affect it.
function recommend(cards,items,day,enabled,terms=null){
 const labelFor=value=>terms?terms[value]:value;
 const rotation=terms?'Daily rotation':'按日轮换';
 const has=(r,k)=>marked(items[r.id],k);
 const visible=cards.filter(r=>!has(r,'hidden'));
 const positive=r=>has(r,'surprise')||has(r,'again');
 const rated=r=>positive(r)||has(r,'known');
 if(!enabled||!visible.some(rated)){
   return daily(visible,day).map(card=>({card,why:rotation+' · '+labelFor(card.route)}));
 }
 const seeds=visible.filter(positive);
 const seedRoutes=new Set(seeds.map(r=>r.route));
 const fresh=visible.filter(r=>!rated(r));
 const adjacent=new Map(),shared=new Map();
 for(const seed of seeds){
   const label=(terms?englishFlags:flags)[has(seed,'surprise')?'surprise':'again'];
   const source=terms?'You marked “'+seed.title+'” as '+label:'你标了“'+label+'”的《'+seed.zh+'》';
   for(const edge of seed.connections){
     if(edge.proof&&!adjacent.has(edge.id))adjacent.set(edge.id,source+' · '+labelFor(edge.kind));
   }
   for(const tag of seed.tags)if(!shared.has(tag))shared.set(tag,source+(terms?' · Shared tag #':' · 同标签 #')+labelFor(tag));
 }
 const tagOf=r=>r.tags.find(tag=>shared.has(tag));
 // Replay at most seven planned days locally. No tracking of actual impressions.
 let last=0;
 for(const r of visible){
   for(const key of ['known','again','surprise']){
     if(has(r,key))last=Math.max(last,items[r.id].marks[key].at);
   }
 }
 const date=new Date(last);
 const start=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
 const offset=Math.max(0,day-start)%7;
 function plan(d,planned){
   const used=new Set(), result=[];
   const available=r=>!used.has(r.route);
   const unused=fresh.filter(r=>!planned.has(r.id));
   function take(pool,reason){
     if(!pool.length)return;
     const card=pool[d%pool.length];
     used.add(card.route);
     planned.add(card.id);
     result.push({card,why:reason(card)});
   }
   // Reserve the one evidence-based slot before the free choice takes its route.
   const linked=unused.filter(r=>adjacent.has(r.id));
   if(linked.length)take(linked,r=>adjacent.get(r.id));
   else take(unused.filter(tagOf),r=>shared.get(tagOf(r)));
   take(unused.filter(available),card=>(terms?'Free exploration · ':'自由探索 · ')+labelFor(card.route));
   if(seeds.length)take(unused.filter(r=>available(r)&&!seedRoutes.has(r.route)),r=>(terms?'Another trail · ':'换条路线 · ')+labelFor(r.route));
   // Relax weekly repetition before resurfacing explicitly rated works.
   for(const group of [unused,fresh,visible]){
     while(result.length<3&&group.some(available)){
       take(group.filter(available),r=>(rated(r)?(terms?'Revisit':'重访旧识'):rotation)+' · '+labelFor(r.route));
     }
   }
   return result;
 }
 const planned=new Set();
 for(let d=day-offset;d<day;d++)plan(d,planned);
 // On the last day leave tomorrow's first three choices free if possible.
 if(offset===6)for(const {card} of plan(day+1,new Set()))planned.add(card.id);
 return plan(day,planned);
}

function merge(library,items){
 const next={...library};
 for(const [id,item] of Object.entries(items)){
   const old=library[id]||{saved:false,visits:[]};
   next[id]={saved:item.saved||old.saved,visits:[...new Set([...item.visits,...old.visits])].sort((a,b)=>a-b)};
   if(old.marks||item.marks){
     const marks={...old.marks};
     for(const [k,v] of Object.entries(item.marks??{})){
       if(!marks[k]||v.at>marks[k].at||(v.at===marks[k].at&&!v.on)) marks[k]=v;
     }
     next[id].marks=marks;
   }
 }
 return next;
}
const serial=(items,personalized=true)=>JSON.stringify({version:2,personalized,items});
if(typeof module!=='undefined')module.exports={daily,recommend,validate,merge,serial,flags,marked,toggleMark};
