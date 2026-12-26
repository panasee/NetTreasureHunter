'use strict';
const $=s=>document.querySelector(s);
const cards=JSON.parse($('#data').textContent);
const latest=cards.reduce((max,r)=>Math.max(max,r.edition??1),1);
const fresh=r=>(r.edition??1)===latest;
const byId=new Map(cards.map(r=>[r.id,r]));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paths={
 save:'M5 3h14v18l-7-5-7 5z',
 search:'M20 20l-4.9-4.9a7.3 7.3 0 1 0-1 1',
 filter:'M3 6h8m4 0h6M3 17h3m4 0h11M11 3v6m-5 5v6',
 dice:'M3 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3ZM8 8h.1M16 16h.1M12 12h.1M16 8h.1M8 16h.1',
 cross:'M5 5l14 14M5 19L19 5',
 storage:'M4 6c0-5 16-5 16 0S4 11 4 6v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0',
 arrow:'M6 18L18 6M6 6h12v12'
};
const icon=(k,w=19)=>'<svg aria-hidden="true" width="'+w+'" height="'+w+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="'+(k==='dice'?2.3:1.8)+'" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="'+paths[k]+'"/></svg>';
const names={all:'探索宝藏',daily:'今日发现',marks:'我的标记',saved:'我的收藏',visited:'访问足迹'};
const fields={category:'分类',type:'类型',lang:'语言',tags:'标签',route:'探索路线'};
const fold=s=>s.normalize('NFKC').toLowerCase();
const fieldValues=(r,k)=>Array.isArray(r[k])?r[k]:[r[k]];
const texts=new Map(cards.map(r=>[r.id,fold([r.zh,r.name,r.summary,r.reason,r.author,r.domain,r.tip,...Object.keys(fields).flatMap(k=>fieldValues(r,k))].join(' '))]));
const art=new Map(cards.map((r,i)=>[r.id,plate(r,i)]));
const journey=new Trail();
const storageKey='internet-treasure-hunter.v1';
let library={},storageError=false,stored=null;
let personalized=true,markFilter='',reasons=new Map();
let view='all',pick='',results=[],lastId,noticeTimer;
function warn(e){
 storageError=true;
 $('#warning').textContent='已暂停写入个人数据。请检查浏览器存储权限与记录格式。'+e.message;
}
try{
 stored=localStorage.getItem(storageKey);
 if(stored!==null){
   const data=JSON.parse(stored);
   library=validate(data);
   if(data.version===2)personalized=data.personalized;
 }
}catch(e){warn(e)}
function persist(next,enabled=personalized){
 if(storageError) return false;
 try{
   if(localStorage.getItem(storageKey)!==stored)throw Error('另一窗口已修改记录，请刷新后重试。');
   const value=serial(next,enabled);
   localStorage.setItem(storageKey,value);
   stored=value;
 }catch(e){warn(e);return false}
 library=next;
 personalized=enabled;
 return true;
}
function info(id){return library[id]||{saved:false,visits:[]}}
function notice(s){
 $('#toast').textContent=s;
 clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>$('#toast').textContent='',1900);
}
const activeMarks=id=>Object.keys(flags).filter(k=>marked(library[id],k));
function feedback(id){
 const message=marked(library[id],'hidden')?'已从默认探索和今日发现隐藏，再点“不感兴趣”可恢复。':
   personalized?'有惊喜、值得再访会引出相关作品。早就知道会减少重复。':'个性化已关闭。标记仍会保留，可在今日发现中开启推荐。';
 return '<div class="feedback"><b>留下标记</b><small>仅保存在本机 · 再点取消</small><div>'+
   Object.entries(flags).map(([key,name])=>'<button data-mark="'+key+'" aria-label="'+name+'" aria-pressed="'+marked(library[id],key)+'">'+name+'</button>').join('')+
   '</div><p role="status" id="response">'+message+'</p></div>';
}
function change(id,action,key){
 const item=info(id);
 let next;
 if(action==='save')next={...item,saved:!item.saved};
 else if(action==='visit')next={...item,visits:[...item.visits,Date.now()]};
 else if(action==='mark'){
   try{next=toggleMark(item,key)}
   catch(e){$('#response').textContent=e.message;return}
 }
 else throw Error('未知操作');
 if(!persist({...library,[id]:next})){
   if($('#detail').open)$('#response').textContent=$('#warning').textContent;
   return;
 }
 render();
 if($('#detail').open){
   const button=$('#detail .save');
   button.outerHTML=saveButton(byId.get(id));
   $('#history').textContent=historyText(id);
   $('#detail [data-random]').disabled=!results.length;
   if(action==='mark'){
     const on=marked(next,key);
     $('#detail [data-mark="'+key+'"]').setAttribute('aria-pressed',on);
     $('#response').textContent=(on?'已标记':'已取消')+'“'+flags[key]+'”。'+
       (marked(next,'hidden')?'已从默认探索和今日发现隐藏，可在「标记」中恢复。':
        key==='later'?(on?'可在「标记」中查看稍后体验。':'已移出稍后体验。'):
        personalized?'今日发现已更新。':'个性化已关闭，标记仍会保留。');
   }
   if(action==='save') $('#detail .save').focus({preventScroll:true});
 }else if(action==='save') notice(next.saved?'已加入收藏':'已取消收藏');
}
function saveButton(r){
 const yes=info(r.id).saved;
 const label=(yes?'取消收藏':'收藏')+' · '+esc(r.zh);
 return '<button class="save" data-save="'+r.id+'" aria-pressed="'+yes+'" aria-label="'+label+'" title="'+label+'">'+icon('save',18)+'</button>';
}
function meta(r){
 const tested=r.check==='实测';
 return '<div class="meta"><b>'+esc(r.category)+'</b> · '+esc(r.lang)+' · '+esc(r.type)+'<span class="checked '+(tested?'tested':'')+'">'+(tested?'已实测':'已读 · 未实测')+'</span></div>';
}
function historyText(id){
 const v=info(id).visits;
 return v.length?'前往原站 '+v.length+' 次 · 最近 '+new Date(v.at(-1)).toLocaleString('zh-CN'):'尚未从这里前往原站';
}
function pool(){
 let a=cards;
 if(view==='daily'){
   const now=new Date();
   const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
   const picks=recommend(cards,library,day,personalized);
   reasons=new Map(picks.map(p=>[p.card.id,p.why]));
   a=picks.map(p=>p.card);
 }
 if(view==='all'&&!$('#q').value.trim())a=cards.filter(r=>!marked(library[r.id],'hidden'));
 if(view==='marks')a=cards.filter(r=>markFilter?marked(library[r.id],markFilter):activeMarks(r.id).length);
 if(view==='saved') a=cards.filter(r=>info(r.id).saved);
 if(view==='visited') a=cards.filter(r=>info(r.id).visits.length).sort((a,b)=>info(b.id).visits.at(-1)-info(a.id).visits.at(-1));
 const terms=fold($('#q').value.trim()).split(/\s+/);
 const selects=[...document.querySelectorAll('#filters select')];
 return a.filter(r=>(!pick||r.pick===pick||r.check===pick||(pick==='新到'&&fresh(r)))&&
   terms.every(t=>texts.get(r.id).includes(t))&&selects.every(s=>!s.value||fieldValues(r,s.id).includes(s.value)));
}
function render(){
 results=pool();
 $('#preferences').hidden=view!=='daily';
 $('#personalize').setAttribute('aria-checked',personalized);
 $('#personalize').disabled=storageError;
 $('#method').textContent=personalized?
   '从“有惊喜”和“值得再访”寻找关联，为自由探索留一站，尽量跨路线。没有反馈时按日轮换。':
   '按日轮换，不参考兴趣。已标为“不感兴趣”的作品仍会隐藏。';
 $('#marked').hidden=view!=='marks';
 if(view==='marks'){
   $('#marked').innerHTML=Object.entries({'':'全部标记',...flags}).map(([k,label])=>{
     const n=cards.filter(r=>k?marked(library[r.id],k):activeMarks(r.id).length).length;
     return '<button data-list="'+k+'" aria-pressed="'+(markFilter===k)+'">'+label+' '+n+'</button>';
   }).join('');
 }
 $('#count').textContent=results.length+' 个';
 $('#title').textContent=names[view];
 document.querySelectorAll('[data-view],[data-pick]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view||b.dataset.pick===pick));
 $('#surprise').disabled=!results.length;
 const active=Object.keys(fields).filter(k=>$('#'+k).value);
 $('#active').innerHTML=active.map(k=>'<button data-unset="'+k+'">'+esc($('#'+k).value)+' ×</button>').join('');
 const filtered=active.length||pick||$('#q').value||markFilter;
 const hiddenAll=!filtered&&(view==='all'||view==='daily')&&!results.length;
 const empty=filtered?'没有匹配的宝藏':hiddenAll?'所有宝藏都已隐藏。可在「标记」中取消“不感兴趣”。':
   view==='marks'?'打开任意宝藏的详情，留下第一枚标记。':
   view==='saved'?'按下卡片右上角的书签，就能在这里找到它。':'从详情前往原站，这里会记下出发时间。';
 $('#grid').innerHTML=results.map(r=>'<article data-open="'+r.id+'">'+art.get(r.id)+saveButton(r)+'<div class="copy">'+meta(r)+
 '<h3><button>'+esc(r.zh)+'</button></h3><div class="orig">'+esc(r.name)+'</div><p>'+esc(r.summary)+'</p>'+
 (view==='daily'?'<div class="why">'+esc(reasons.get(r.id))+'</div>':'')+
 (view==='visited'?'<p>'+historyText(r.id)+'</p>':'')+
 (activeMarks(r.id).length?'<div class="stamps">'+activeMarks(r.id).map(k=>flags[k]).join(' · ')+'</div>':'')+
 '<div class="tags">'+r.tags.map(t=>'<button data-tag="'+esc(t)+'"># '+esc(t)+'</button>').join('')+'</div></div></article>').join('')||
 '<div class="empty"><p>'+empty+'</p><button class="secondary" '+(filtered?'data-reset':hiddenAll?'data-view="marks"':'data-view="all"')+'>'+(filtered?'清空条件':hiddenAll?'查看标记':'去探索')+'</button></div>';
}
const topBar=(s,r)=>'<div class="dialogtop"><span>'+esc(s)+'</span>'+(r?saveButton(r):'')+'<button class="close" aria-label="关闭">'+icon('cross')+'</button></div>';
const link=(url,title)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+' ↗</a>';
function show(r,mode='start'){
 const d=$('#detail');
 if(mode==='start')journey.start(r.id);
 else if(mode==='follow')journey.follow(r.id);
 const map=mode==='map';
 d.classList.toggle('atlas',map);
 d.setAttribute('aria-label',map?'宝藏地图':'资源详情');
 lastId=r.id;
 const source=/^https?:\/\//.test(r.source)?link(r.source,'查看发现来源'):'检索词「'+esc(r.source)+'」';
 d.innerHTML=map?chart(r,journey,byId):topBar((r.pick||(fresh(r)?'本期新到':'精选'))+'　/　'+r.domain,r)+
 (journey.steps.length>1?itinerary(journey,byId):'')+'<div class="inside">'+meta(r)+
 '<h2>'+esc(r.zh)+'</h2><div class="orig">'+esc(r.name)+' · '+esc(r.author)+'</div><p>'+esc(r.summary)+'</p>'+
 '<h4>为什么值得看</h4><p>'+esc(r.reason)+'</p><h4>从这里开始</h4><p class="note">'+esc(r.tip)+'</p>'+
 '<p>'+esc(r.limit)+'</p><div class="actions"><a class="primary" data-visit="'+r.id+'" href="'+esc(r.canonical)+'" target="_blank" rel="noopener noreferrer">前往原站 '+icon('arrow')+'</a>'+
 '<button class="secondary" data-random '+(results.length?'':'disabled')+'>再抽一个</button>'+
 '<button class="secondary" data-atlas>宝藏地图 · '+r.connections.length+' 条线索</button></div>'+
 feedback(r.id)+
 '<div class="details"><p>'+esc(r.access)+'</p><p id="history">'+historyText(r.id)+'</p>'+
 '<h4>发现路径 · '+esc(r.strategy)+'</h4><p>'+esc(r.trail)+'</p><p>'+source+'</p>'+
 '<h4>核验记录 · '+esc(r.verified)+'</h4><p>'+esc(r.evidence)+'</p>'+
 '<p>'+link(r.url,'原始地址')+'　'+(r.final?link(r.final,'核验地址'):'最终地址未确认')+(r.code?'　'+link(r.code,'源码'):'')+'</p></div>'+
 '<h4>沿着「'+esc(r.route)+'」继续</h4><div class="chain">'+r.related.map(id=>'<button data-open="'+id+'">'+esc(byId.get(id).zh)+' →</button>').join('')+'</div></div>';
 if(!d.open)d.showModal();
 d.scrollTop=0;
 const stop=d.querySelector('[aria-current="step"]');
 if(stop)stop.parentElement.scrollLeft=stop.offsetLeft-(stop.parentElement.clientWidth-stop.offsetWidth)/2;
 d.querySelector(map?'h2':'.close').focus({preventScroll:true});
}
function surprise(){
 const candidates=results.length>1?results.filter(r=>r.id!==lastId):results;
 if(candidates.length) show(candidates[Math.floor(Math.random()*candidates.length)]);
}
function reset(){
 pick='';markFilter='';$('#q').value='';
 for(const k of Object.keys(fields))$('#'+k).value='';
}
for(const [k,label] of Object.entries(fields)){
 const sel=document.createElement('select');
 sel.id=k;sel.setAttribute('aria-label',label);sel.add(new Option('全部'+label,''));
 const values=[...new Set(cards.flatMap(r=>fieldValues(r,k)))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
 for(const v of values)sel.add(new Option(v,v));
 sel.onchange=render;
 $('#filters').append(sel);
}
$('#filters').insertAdjacentHTML('beforeend','<button data-reset>重置</button>');
$('#q').oninput=render;
$('#surprise').insertAdjacentHTML('afterbegin',icon('dice',21));
$('#surprise').onclick=surprise;
$('#personalize').onclick=()=>{if(persist(library,!personalized))render()};
$('#manage').innerHTML=icon('storage',21);
$('.search').insertAdjacentHTML('afterbegin',icon('search'));
$('#filter').insertAdjacentHTML('afterbegin',icon('filter'));
$('#filter').onclick=()=>{
 $('#filters').hidden=!$('#filters').hidden;
 $('#filter').setAttribute('aria-expanded',!$('#filters').hidden);
};
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a,article,dialog');
 if(!el)return;
 const a=el.dataset;
 if(el.matches('.close'))return el.closest('dialog').close();
 if('atlas' in a){
   if(!journey.current){
     const hub=cards.reduce((x,y)=>x.connections.length>=y.connections.length?x:y);
     journey.start(hub.id);
   }
   return show(byId.get(journey.current),'map');
 }
 if(a.follow){
   journey.follow(a.follow);
   return show(byId.get(journey.current),'map');
 }
 if('read' in a)return show(byId.get(journey.current),'read');
 if('step' in a){
   journey.jump(Number(a.step));
   return show(byId.get(journey.current),$('#detail').classList.contains('atlas')?'map':'read');
 }
 if(a.save)return change(a.save,'save');
 if(a.mark)return change(journey.current,'mark',a.mark);
 if(a.visit)return change(a.visit,'visit');
 if('random' in a)return surprise();
 if(a.tag)$('#tags').value=a.tag;
 else if(a.unset)$('#'+a.unset).value='';
 else if(a.view){view=a.view;reset()}
 else if('pick' in a)pick=a.pick;
 else if('list' in a)markFilter=a.list;
 else if('reset' in a){
   reset();
 }else{
   const card=el.closest('[data-open]');
   if(card)show(byId.get(card.dataset.open),card.closest('dialog')?'follow':'start');
   return;
 }
 render();
});
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]')&&!e.target.matches('input,select')){
   e.preventDefault();$('#q').focus();
 }
});
$('#manage').onclick=()=>{
 const d=$('#backup');
 d.innerHTML=topBar('个人数据')+'<div class="inside"><h2>收藏、足迹与标记</h2><p>记录保存在当前浏览器。移动网页、更换浏览器或清理数据前，请先导出。足迹只代表点击前往原站。</p><p>合并时保留双方收藏和足迹，每种标记采用时间较新的操作。个性化开关保持本机设置。备份含个人浏览偏好，请妥善保管。</p><div class="actions"><a download="treasure-library.json" id="download" class="primary">导出 JSON</a><button class="secondary" id="choose">合并备份</button><input id="load" type="file" accept=".json" hidden></div><p role="status" id="result"></p></div>';
 d.showModal();
 const download=$('#download');
 let blob;
 function updateExport(){
   if(blob)URL.revokeObjectURL(blob);
   blob=URL.createObjectURL(new Blob([serial(library,personalized)],{type:'application/json'}));
   download.href=blob;
 }
 if(storageError){
   download.hidden=true;
   $('#choose').disabled=true;
   $('#result').textContent=$('#warning').textContent;
   return;
 }
 updateExport();
 d.onclose=()=>URL.revokeObjectURL(blob);
 $('#choose').onclick=()=>$('#load').click();
 $('#load').onchange=async e=>{
   if(!e.target.files.length)return;
   try{
     const items=validate(JSON.parse(await e.target.files[0].text()));
     const next=merge(library,items);
     if(!persist(next))throw Error('无法持久保存');
     updateExport();render();$('#result').textContent='合并成功，共读取 '+Object.keys(items).length+' 条记录。';
   }catch(err){$('#result').textContent='导入失败：'+err.message}
 };
};
render();
