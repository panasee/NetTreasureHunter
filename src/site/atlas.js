// Page-local trail, separate from the user's external visits.
class Trail {
 constructor(){this.steps=[];this.index=-1}
 get current(){return this.steps[this.index]}
 start(id){this.steps=[id];this.index=0}
 follow(id){
   if(id===this.current)return;
   this.steps.splice(this.index+1,Infinity,id);
   this.index++;
 }
 jump(index){
   if(!Number.isInteger(index)||index<0||index>=this.steps.length)throw Error('没有这一站');
   this.index=index;
 }
}
if(typeof module!=='undefined')module.exports={Trail};

function itinerary(path,items){
 const stops=path.steps.map((id,i)=>'<button data-step="'+i+'" '+(i===path.index?'aria-current="step" disabled':'')+'>'+
   (i+1)+' · '+esc(items.get(id).title)+'</button>');
 return '<div class="itinerary"><button aria-label="'+t('上一站','Previous stop')+'" data-step="'+(path.index-1)+'" '+(path.index?'':'disabled')+'>←</button>'+
   '<div class="stops" aria-label="'+t('本次路线','Current trail')+'">'+stops.join('<span>›</span>')+'</div>'+
   '<button aria-label="'+t('前进一站','Next stop')+'" data-step="'+(path.index+1)+'" '+(path.index+1===path.steps.length?'disabled':'')+'>→</button></div>';
}

function chart(r,path,items){
 const n=r.connections.length;
 const lines=r.connections.map((edge,i)=>{
   const y=(i+.5)*100/n;
   return '<path d="M0 50 C52 50 48 '+y+' 100 '+y+'" vector-effect="non-scaling-stroke" '+(edge.proof?'':'stroke-dasharray="4 5"')+'/>';
 }).join('');
 const branches=r.connections.map(edge=>{
   const target=items.get(edge.id);
   const seen=path.steps.includes(edge.id);
   const why=edge.proof?'<a class="proof" href="'+esc(edge.proof)+'" target="_blank" rel="noopener noreferrer" title="'+t('核验于 ','Checked on ')+esc(edge.verified)+'">'+t('依据 ↗','Source ↗')+'</a>':'';
   return '<div class="branch '+(edge.proof?'sourced':'editor')+'"><button data-follow="'+edge.id+'">'+
     '<small>'+esc(term(edge.kind))+(seen?t(' · 走过',' · Seen'):'')+'</small><strong>'+esc(target.title)+' →</strong>'+
     '<span>'+esc(term(edge.note))+'</span></button>'+why+'</div>';
 }).join('');
 return '<div class="charthead"><div><b>'+t('宝藏地图','Treasure map')+'</b>　<span>'+t('全库漫游','All trails')+'</span></div><button class="close" aria-label="'+t('关闭','Close')+'">'+icon('cross')+'</button></div>'+
   itinerary(path,items)+
   '<div class="chart"><div class="center"><div class="porthole">'+art.get(r.id)+'</div>'+
   '<small>'+t('第 ','Stop ')+(path.index+1)+t(' 站　/　',' / ')+esc(term(r.category))+'</small><h2 tabindex="-1">'+esc(r.title)+'</h2>'+
   '<p>'+esc(r.summary)+'</p><button class="primary" data-read>'+t('查看详情 ','Details ')+icon('arrow',16)+'</button></div>'+
   '<svg class="lines" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+lines+'</svg>'+
   '<div class="branches">'+branches+'</div></div>'+
   '<div class="legend"><span>'+t('原站有据','Documented')+'</span><span>'+t('编辑关联','Editorial link')+'</span><small>'+t('选择一站继续 · 刷新后路线清空','Pick a stop to continue. Refreshing resets the trail.')+'</small></div>';
}
