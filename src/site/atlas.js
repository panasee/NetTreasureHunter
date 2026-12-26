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
   (i+1)+' · '+esc(items.get(id).zh)+'</button>');
 return '<div class="itinerary"><button aria-label="上一站" data-step="'+(path.index-1)+'" '+(path.index?'':'disabled')+'>←</button>'+
   '<div class="stops" aria-label="本次路线">'+stops.join('<span>›</span>')+'</div>'+
   '<button aria-label="前进一站" data-step="'+(path.index+1)+'" '+(path.index+1===path.steps.length?'disabled':'')+'>→</button></div>';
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
   const why=edge.proof?'<a class="proof" href="'+esc(edge.proof)+'" target="_blank" rel="noopener noreferrer" title="核验于 '+esc(edge.verified)+'">依据 ↗</a>':'';
   return '<div class="branch '+(edge.proof?'sourced':'editor')+'"><button data-follow="'+edge.id+'">'+
     '<small>'+esc(edge.kind)+(seen?' · 走过':'')+'</small><strong>'+esc(target.zh)+' →</strong>'+
     '<span>'+esc(edge.note)+'</span></button>'+why+'</div>';
 }).join('');
 return '<div class="charthead"><div><b>宝藏地图</b>　<span>全库漫游</span></div><button class="close" aria-label="关闭">'+icon('cross')+'</button></div>'+
   itinerary(path,items)+
   '<div class="chart"><div class="center"><div class="porthole">'+art.get(r.id)+'</div>'+
   '<small>第 '+(path.index+1)+' 站　/　'+esc(r.category)+'</small><h2 tabindex="-1">'+esc(r.zh)+'</h2>'+
   '<p>'+esc(r.summary)+'</p><button class="primary" data-read>查看详情 '+icon('arrow',16)+'</button></div>'+
   '<svg class="lines" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+lines+'</svg>'+
   '<div class="branches">'+branches+'</div></div>'+
   '<div class="legend"><span>原站有据</span><span>编辑关联</span><small>选择一站继续 · 刷新后路线清空</small></div>';
}
