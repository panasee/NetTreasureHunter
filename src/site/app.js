'use strict';
const $=s=>document.querySelector(s);
const originals=JSON.parse($('#data').textContent).map(r=>({...r,title:r.zh}));
const {entries,terms}=JSON.parse($('#english').textContent);
const translated=originals.map(r=>({...r,...entries[r.id]}));
const languageKey='internet-treasure-hunter.language';
let english=true, cards=translated, byId, names, markLabels;
const t=(zh,en)=>english?en:zh;
const term=value=>t(value,terms[value]);
const latest=cards.reduce((max,r)=>Math.max(max,r.edition??1),1);
const fresh=r=>(r.edition??1)===latest;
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
const fields={category:'分类',type:'类型',lang:'语言',tags:'标签',route:'探索路线'};
const fold=s=>s.normalize('NFKC').toLowerCase();
const fieldValues=(r,k)=>Array.isArray(r[k])?r[k]:[r[k]];
// Index both languages once. Filter values, artwork, routes and saved IDs stay stable.
const texts=new Map(originals.map(r=>{
 const meta=Object.keys(fields).flatMap(k=>fieldValues(r,k));
 const en=entries[r.id];
 return [r.id,fold([r.zh,r.name,r.summary,r.reason,r.author,r.domain,r.tip,
   en.title,en.summary,en.reason,en.author,en.tip,...meta,...meta.map(v=>terms[v])].join(' '))];
}));
const art=new Map(cards.map((r,i)=>[r.id,plate(r,i)]));
const journey=new Trail();
const storageKey='internet-treasure-hunter.v1';
let library={},storageError=false,stored=null;
let personalized=true,markFilter='',reasons=new Map();
let view='all',pick='',results=[],lastId,noticeTimer;
function warn(e){
 storageError=true;
 $('#warning').textContent=t('已暂停写入个人数据。请检查浏览器存储权限与记录格式。','Saving paused. Check browser storage permissions and backup format. ')+e.message;
}
try{
 english=localStorage.getItem(languageKey)!=='zh-CN';
 stored=localStorage.getItem(storageKey);
 if(stored!==null){
   const data=JSON.parse(stored);
   library=validate(data,english);
   if(data.version===2)personalized=data.personalized;
 }
}catch(e){warn(e)}
function persist(next,enabled=personalized){
 if(storageError) return false;
 try{
   if(localStorage.getItem(storageKey)!==stored)throw Error(t('另一窗口已修改记录，请刷新后重试。','Your data changed in another tab. Refresh and try again.'));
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
 const message=marked(library[id],'hidden')?t('已从默认探索和今日发现隐藏，再点“不感兴趣”可恢复。','Hidden from Explore and Daily. Select “Not interested” again to restore it.'):
   personalized?t('有惊喜、值得再访会引出相关作品。早就知道会减少重复。','Surprising and Worth revisiting bring up related finds. Already knew it reduces repeats.'):t('个性化已关闭。标记仍会保留，可在今日发现中开启推荐。','Marks are saved. Enable personalization in Daily to use them for recommendations.');
 return '<div class="feedback"><b>'+t('留下标记','Leave a mark')+'</b><small>'+t('仅保存在本机 · 再点取消','Local only · Select again to undo')+'</small><div>'+
   Object.entries(markLabels).map(([key,name])=>'<button data-mark="'+key+'" aria-label="'+name+'" aria-pressed="'+marked(library[id],key)+'">'+name+'</button>').join('')+
   '</div><p role="status" id="response">'+message+'</p></div>';
}
function change(id,action,key){
 const item=info(id);
 let next;
 if(action==='save')next={...item,saved:!item.saved};
 else if(action==='visit')next={...item,visits:[...item.visits,Date.now()]};
 else if(action==='mark'){
   try{next=toggleMark(item,key,Date.now(),english)}
   catch(e){$('#response').textContent=e.message;return}
 }
 else throw Error(t('未知操作','Unknown action'));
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
     $('#response').textContent=(on?t('已标记','Added '):t('已取消','Removed '))+'“'+markLabels[key]+t('”。','”. ')+
       (marked(next,'hidden')?t('已从默认探索和今日发现隐藏，可在「标记」中恢复。','Hidden from Explore and Daily. Restore it under Marks.'):
        key==='later'?(on?t('可在「标记」中查看稍后体验。','Find it under Marks.'):t('已移出稍后体验。','Removed from Try later.')):
        personalized?t('今日发现已更新。','Daily picks updated.'):t('个性化已关闭，标记仍会保留。','Personalization is off. Marks are still saved.'));
   }
   if(action==='save') $('#detail .save').focus({preventScroll:true});
 }else if(action==='save') notice(next.saved?t('已加入收藏','Saved'):t('已取消收藏','Removed from Saved'));
}
function saveButton(r){
 const yes=info(r.id).saved;
 const label=(yes?t('取消收藏','Unsave'):t('收藏','Save'))+' · '+esc(r.title);
 return '<button class="save" data-save="'+r.id+'" aria-pressed="'+yes+'" aria-label="'+label+'" title="'+label+'">'+icon('save',18)+'</button>';
}
function meta(r){
 const tested=r.check==='实测';
 return '<div class="meta"><b>'+esc(term(r.category))+'</b> · '+esc(term(r.lang))+' · '+esc(term(r.type))+'<span class="checked '+(tested?'tested':'')+'">'+(tested?t('已实测','Tested'):t('已读 · 未实测','Read · Untested'))+'</span></div>';
}
function historyText(id){
 const v=info(id).visits;
 return v.length?t(''+t('前往原站 ','Visit site ')+v.length+' 次 · 最近 ','Clicks to original site: '+v.length+' · Last ')+new Date(v.at(-1)).toLocaleString(document.documentElement.lang):t('尚未从这里前往原站','No visits from here yet.');
}
function pool(){
 let a=cards;
 if(view==='daily'){
   const now=new Date();
   const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
   const picks=recommend(cards,library,day,personalized,english?terms:null);
   reasons=new Map(picks.map(p=>[p.card.id,p.why]));
   a=picks.map(p=>p.card);
 }
 if(view==='all'&&!$('#q').value.trim())a=cards.filter(r=>!marked(library[r.id],'hidden'));
 if(view==='marks')a=cards.filter(r=>markFilter?marked(library[r.id],markFilter):activeMarks(r.id).length);
 if(view==='saved') a=cards.filter(r=>info(r.id).saved);
 if(view==='visited') a=cards.filter(r=>info(r.id).visits.length).sort((a,b)=>info(b.id).visits.at(-1)-info(a.id).visits.at(-1));
 const query=fold($('#q').value.trim()).split(/\s+/);
 const selects=[...document.querySelectorAll('#filters select')];
 return a.filter(r=>(!pick||r.pick===pick||r.check===pick||(pick==='新到'&&fresh(r)))&&
   query.every(word=>texts.get(r.id).includes(word))&&selects.every(s=>!s.value||fieldValues(r,s.id).includes(s.value)));
}
function render(){
 results=pool();
 $('#preferences').hidden=view!=='daily';
 $('#personalize').setAttribute('aria-checked',personalized);
 $('#personalize').disabled=storageError;
 $('#method').textContent=personalized?
   t('从“有惊喜”和“值得再访”寻找关联，为自由探索留一站，尽量跨路线。没有反馈时按日轮换。','Surprising and Worth revisiting guide related picks. We leave room for a detour. Without feedback, picks rotate daily.'):
   t('按日轮换，不参考兴趣。已标为“不感兴趣”的作品仍会隐藏。','Picks rotate daily without using your interests. Hidden items stay hidden.');
 $('#marked').hidden=view!=='marks';
 if(view==='marks'){
   $('#marked').innerHTML=Object.entries({'':t('全部标记','All marks'),...markLabels}).map(([k,label])=>{
     const n=cards.filter(r=>k?marked(library[r.id],k):activeMarks(r.id).length).length;
     return '<button data-list="'+k+'" aria-pressed="'+(markFilter===k)+'">'+label+' '+n+'</button>';
   }).join('');
 }
 $('#count').textContent=results.length+t(' 个',results.length===1?' find':' finds');
 $('#title').textContent=names[view];
 document.querySelectorAll('[data-view],[data-pick]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view||b.dataset.pick===pick));
 $('#surprise').disabled=!results.length;
 const active=Object.keys(fields).filter(k=>$('#'+k).value);
 $('#active').innerHTML=active.map(k=>'<button data-unset="'+k+'">'+esc(term($('#'+k).value))+' ×</button>').join('');
 const filtered=active.length||pick||$('#q').value||markFilter;
 const hiddenAll=!filtered&&(view==='all'||view==='daily')&&!results.length;
 const empty=filtered?t('没有匹配的宝藏','No matches. Try another search or filter.'):hiddenAll?t('所有宝藏都已隐藏。可在「标记」中取消“不感兴趣”。','Everything is hidden. Undo “Not interested” under Marks.'):
   view==='marks'?t('打开任意宝藏的详情，留下第一枚标记。','Open a find to leave your first mark.'):
   view==='saved'?t('按下卡片右上角的书签，就能在这里找到它。','Tap the bookmark on a card to save it here.'):t('从详情前往原站，这里会记下出发时间。','When you visit an original site, your departure time appears here.');
 $('#grid').innerHTML=results.map(r=>'<article data-open="'+r.id+'">'+art.get(r.id)+saveButton(r)+'<div class="copy">'+meta(r)+
 '<h3><button>'+esc(r.title)+'</button></h3><div class="orig">'+esc(r.name)+'</div><p>'+esc(r.summary)+'</p>'+
 (view==='daily'?'<div class="why">'+esc(reasons.get(r.id))+'</div>':'')+
 (view==='visited'?'<p>'+historyText(r.id)+'</p>':'')+
 (activeMarks(r.id).length?'<div class="stamps">'+activeMarks(r.id).map(k=>markLabels[k]).join(' · ')+'</div>':'')+
 '<div class="tags">'+r.tags.map(tag=>'<button data-tag="'+esc(tag)+'"># '+esc(term(tag))+'</button>').join('')+'</div></div></article>').join('')||
 '<div class="empty"><p>'+empty+'</p><button class="secondary" '+(filtered?'data-reset':hiddenAll?'data-view="marks"':'data-view="all"')+'>'+(filtered?t('清空条件','Clear filters'):hiddenAll?t('查看标记','View marks'):t('去探索','Explore'))+'</button></div>';
}
const topBar=(s,r)=>'<div class="dialogtop"><span>'+esc(s)+'</span>'+(r?saveButton(r):'')+'<button class="close" aria-label="'+t('关闭','Close')+'">'+icon('cross')+'</button></div>';
const link=(url,title)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+' ↗</a>';
function show(r,mode='start'){
 const d=$('#detail');
 if(mode==='start')journey.start(r.id);
 else if(mode==='follow')journey.follow(r.id);
 const map=mode==='map';
 d.classList.toggle('atlas',map);
 d.setAttribute('aria-label',map?t('宝藏地图','Treasure map'):t('资源详情','Details'));
 lastId=r.id;
 const source=/^https?:\/\//.test(r.source)?link(r.source,t('查看发现来源','Discovery source')):t('检索词「','Search query “')+esc(r.source)+t('」','”');
 d.innerHTML=map?chart(r,journey,byId):topBar((r.pick?t(r.pick,r.pick==='优先体验'?'Start here':'Unexpected'):fresh(r)?t('本期新到','New'):t('精选','Selected'))+'　/　'+r.domain,r)+
 (journey.steps.length>1?itinerary(journey,byId):'')+'<div class="inside">'+meta(r)+
 '<h2>'+esc(r.title)+'</h2><div class="orig">'+esc(r.name)+' · '+esc(r.author)+'</div><p>'+esc(r.summary)+'</p>'+
 '<h4>'+t('为什么值得看','Why visit')+'</h4><p>'+esc(r.reason)+'</p><h4>'+t('从这里开始','Try this first')+'</h4><p class="note">'+esc(r.tip)+'</p>'+
 '<p>'+esc(r.limit)+'</p><div class="actions"><a class="primary" data-visit="'+r.id+'" href="'+esc(r.canonical)+'" target="_blank" rel="noopener noreferrer">'+t('前往原站 ','Visit site ')+icon('arrow')+'</a>'+
 '<button class="secondary" data-random '+(results.length?'':'disabled')+'>'+t('再抽一个','Surprise me again')+'</button>'+
 '<button class="secondary" data-atlas>'+t('宝藏地图 · ','Treasure map · ')+r.connections.length+t(' 条线索',' links')+'</button></div>'+
 feedback(r.id)+
 '<div class="details"><p>'+esc(r.access)+'</p><p id="history">'+historyText(r.id)+'</p>'+
 '<h4>'+t('发现路径 · ','Discovery trail · ')+esc(term(r.strategy))+'</h4><p>'+esc(r.trail)+'</p><p>'+source+'</p>'+
 '<h4>'+t('核验记录 · ','Checked · ')+esc(r.verified)+'</h4><p>'+esc(r.evidence)+'</p>'+
 '<p>'+link(r.url,t('原始地址','Original URL'))+'　'+(r.final?link(r.final,t('核验地址','Checked URL')):t('最终地址未确认','Final URL unconfirmed'))+(r.code?'　'+link(r.code,t('源码','Source code')):'')+'</p></div>'+
 '<h4>'+t('沿着「','Continue on “')+esc(term(r.route))+t('」继续','”')+'</h4><div class="chain">'+r.related.map(id=>'<button data-open="'+id+'">'+esc(byId.get(id).title)+' →</button>').join('')+'</div></div>';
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
const fieldNames={category:'categories',type:'types',lang:'languages',tags:'tags',route:'trails'};
function setLanguage(en){
 english=en;
 document.documentElement.lang=t('zh-CN','en');
 document.title=t('互联网寻宝 · Internet Treasure Hunter','Internet Treasure Hunter');
 cards=english?translated:originals;
 byId=new Map(cards.map(r=>[r.id,r]));
 names=english?{all:'Explore',daily:'Daily picks',marks:'My marks',saved:'Saved',visited:'History'}:
   {all:'探索宝藏',daily:'今日发现',marks:'我的标记',saved:'我的收藏',visited:'访问足迹'};
 markLabels=english?englishFlags:flags;
 for(const el of document.querySelectorAll('[data-en]')){
   el.dataset.zh??=el.textContent;
   el.textContent=t(el.dataset.zh,el.dataset.en);
 }
 for(const btn of document.querySelectorAll('[data-lang]')){
   btn.setAttribute('aria-pressed',btn.dataset.lang===document.documentElement.lang);
 }
 $('nav').setAttribute('aria-label',t('个人书架','Library'));
 $('#marked').setAttribute('aria-label',t('按个人标记筛选','Filter by mark'));
 $('#manage').title=t('数据与备份','Data and backup');
 $('#manage').setAttribute('aria-label',$('#manage').title);
 $('#q').placeholder=t('搜名称、标签、关键词…','Search names, tags or keywords…');
 $('#q').setAttribute('aria-label',t('搜索宝藏','Search finds'));
 const selected=Object.fromEntries([...document.querySelectorAll('#filters select')].map(s=>[s.id,s.value]));
 $('#filters').replaceChildren();
 for(const [k,label] of Object.entries(fields)){
  const sel=document.createElement('select');
  sel.id=k;
  const all=t('全部'+label,'All '+fieldNames[k]);
  sel.setAttribute('aria-label',all);sel.add(new Option(all,''));
  const values=[...new Set(cards.flatMap(r=>fieldValues(r,k)))].sort((a,b)=>term(a).localeCompare(term(b),document.documentElement.lang));
  for(const v of values)sel.add(new Option(term(v),v));
  if(selected[k])sel.value=selected[k];
  sel.onchange=render;
  $('#filters').append(sel);
 }
 $('#filters').insertAdjacentHTML('beforeend','<button data-reset>'+t('重置','Reset')+'</button>');
 render();
}
$('#languages').onclick=e=>{
 const lang=e.target.closest('[data-lang]')?.dataset.lang;
 if(!lang||lang===document.documentElement.lang)return;
 setLanguage(lang==='en');
 try{localStorage.setItem(languageKey,lang)}
 catch{notice(t('浏览器未能保存语言设置。','The browser could not save your language setting.'))}
};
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
 d.innerHTML=topBar(t('个人数据','Personal data'))+'<div class="inside"><h2>'+t('收藏、足迹与标记','Saved finds, history and marks')+'</h2><p>'+t('记录保存在当前浏览器。移动网页、更换浏览器或清理数据前，请先导出。足迹只代表点击前往原站。','Your data stays in this browser. Export before switching browsers, moving the page or clearing data. History records clicks to external sites.')+'</p><p>'+
   t('合并时保留双方收藏和足迹，每种标记采用时间较新的操作。个性化开关保持本机设置。备份含个人浏览偏好，请妥善保管。','Merging keeps both sets of bookmarks and visits, the latest action for each mark and your current personalization setting. Keep backups private.')+'</p><div class="actions"><a download="treasure-library.json" id="download" class="primary">'+t('导出 JSON','Export JSON')+'</a><button class="secondary" id="choose">'+t('合并备份','Merge backup')+'</button><input id="load" type="file" accept=".json" hidden></div><p role="status" id="result"></p></div>';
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
     const items=validate(JSON.parse(await e.target.files[0].text()),english);
     const next=merge(library,items);
     if(!persist(next))throw Error(t('无法持久保存','Could not save changes'));
     updateExport();render();$('#result').textContent=t('合并成功，共读取 ','Merged records: ')+Object.keys(items).length+t(' 条记录。','.');
   }catch(err){$('#result').textContent=t('导入失败：','Import failed: ')+err.message}
 };
};
setLanguage(english);
