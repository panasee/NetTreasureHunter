// Original field-guide plates. Shapes represent themes, never screenshots of the sites.
function plate(r,index){
  const palettes=[['#103e4a','#f6de9e','#f89467'],['#f3c78d','#753d2b','#ca572f'],['#b4d7cf','#125360','#f4ecbc'],['#d1c3d7','#533f60','#fcf5d0'],['#e1e3b2','#295349','#df8053'],['#efb29a','#713f35','#fff0c7']];
  const [bg,ink,pop]=palettes[index%palettes.length];
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const rotate=(n,fn)=>repeat(n,i=>'<g transform="rotate('+360*i/n+')">'+fn(i)+'</g>');
  const circle=(d,fill='none',x=0,y=0)=>'<circle cx="'+x+'" cy="'+y+'" r="'+d+'" fill="'+fill+'"/>';
  const line=d=>'<path d="'+d+'"/>';
  const disk=(d,fill)=>circle(d,fill)+circle(d-4);
  let body='';
  const ix=parseInt(r.id.slice(-4),16);
  const n=ix%7+5;
  const plateKey={
    'trail_art:1':'池塘','trail_art:2':'展柜','trail_art:3':'词塔','trail_art:4':'山色',
    'trail_science:1':'频谱','trail_science:2':'扶桑','trail_languages:1':'墙面','trail_languages:2':'谚语',
    'round2:1':'织唛','round2:6':'瞭望塔','round2:8':'雪晶','round2:11':'舞台',
    'round2:17':'展厅','round2:18':'月球','round2:19':'相册','round2:20':'猫'
  };
  switch(plateKey[r.record]||r.route){
    case '展柜':
      body='<rect x="-59" y="-57" width="118" height="114" fill="'+pop+'"/>'+
        '<rect x="-52" y="-50" width="104" height="100" fill="'+bg+'"/>'+
        line('M-52-18H52M-52 17H52M-17-50V50M17-50V50')+
        [...'∞五Φβ桔◇文Ωπ'].map((v,i)=>'<text text-anchor="middle" stroke="none" fill="'+ink+'" font-size="21" font-family="Georgia,serif" x="'+(i%3-1)*34+'" y="'+(Math.floor(i/3)*34-27)+'">'+v+'</text>').join('');
      break;
    case '池塘':
      body=repeat(5,i=>'<ellipse cy="19" rx="'+(62+24*i)+'" ry="'+(9+i*7)+'"/>')+
        '<path fill="'+pop+'" d="M-52 16Q-57-1-36-25Q-15-35 0-31Q15-35 36-25Q57-1 52 16Q0 25-52 16Z"/>'+
        [-27,27].map(x=>circle(19,bg,x,-24)+circle(10,ink,x,-24)+circle(3,bg,x+4,-27)).join('')+
        line('M-27 1Q0 18 27 1');
      break;
    case '词塔':
      body=line('M-116 46H116M-75-47V46M0-47V46M75-47V46')+
        [3,6,4].map((m,j)=>repeat(m,i=>'<rect rx="3" x="'+((j-1)*75-36+i*5)+'" y="'+(33-i*15)+'" width="'+(72-i*10)+'" height="12" fill="'+(i%2?bg:pop)+'"/>')).join('');
      break;
    case '山色':
      body=circle(25,pop,24,-21)+repeat(6,i=>'<path fill="'+(i===5?ink:bg)+'" d="M-210 80'+
        Array.from({length:30},(_,j)=>'L'+(j*15-210)+' '+Math.round(i*17-25+15*Math.sin(j*.5+i)+9*Math.cos(j*1.3-i*.82))).join('')+'V80Z"/>');
      break;
    case '频谱':
      body=repeat(45,j=>repeat(12,i=>Math.sin(i*.56+j*.17)+Math.cos(j*.77-i*.43)>.35?'<rect x="'+(j*6-133)+'" y="'+(i*9-52)+'" width="4" height="6" fill="'+(i%3?pop:ink)+'"/>':''));
      break;
    case '扶桑':
      body=rotate(5,()=>'<path d="M0 0Q-47-48-10-59Q31-70 21-34Q8-5 0 0Z" fill="'+pop+'"/>'+line('M0 0Q-9-43 4-50M0 0Q-28-42-9-48'))+disk(12,bg)+line('M0 0L35-33')+circle(6,ink,35,-33);
      break;
    case '墙面':
      body=repeat(8,i=>line('M-117 '+(i*17-63)+'h234'+repeat(6,j=>'M'+(j*40-110+(i%2)*17)+' '+(i*17-63)+'v17')))+
        [-28,28].map(x=>circle(20,pop,x,-16)+circle(11,bg,x,-16)+circle(5,ink,x+3,-19)).join('')+
        '<rect x="-42" y="18" width="84" height="16" fill="'+pop+'"/>'+repeat(12,i=>line('M'+(i*7-39)+' 18v16'));
      break;
    case '谚语':
      body='<path fill="'+pop+'" d="M-83-44H83V27H18L-12 52V27H-83Z"/>'+
        '<text x="0" y="10" text-anchor="middle" font-family="Georgia,serif" font-size="51" fill="'+ink+'">¿…?</text>';
      break;
    case '猫':
      body=disk(60,pop)+'<path fill="'+bg+'" d="M-47 5L-45-38L-19-21Q0-27 19-21L45-38L47 5C52 58-52 58-47 5Z"/>'+
        line('M-30 6q8 10 16 0M14 6q8 10 16 0M-4 16h8l-4 4zM0 20q-4 9-10 3M0 20q4 9 10 3M-18 18l-52-5M-18 21l-48 6M18 18l52-5M18 21l48 6')+
        repeat(3,i=>line('M'+(i-1)*9+' -20v11'));
      break;
    case '织唛':
      body='<g transform="rotate(-9)"><rect x="-97" y="-34" width="194" height="68" fill="'+pop+'"/>'+
        '<rect x="-90" y="-27" width="180" height="54" stroke-dasharray="3 3"/>'+
        line('M-62 8v-23M-69-5l7 8 7-8M-74 9l4 9h16l4-9zM-35-14H75M-35-6H54M-35 5H67M-35 13H40')+'</g>';
      break;
    case '雪晶':
      body=rotate(6,()=>line('M0-60V0M-12-50L0-38L12-50M-16-42L0-26L16-42M-8-15L0-26L8-15L0-5Z')+circle(3,pop,0,-60))+disk(8,pop);
      break;
    case '瞭望塔':
      body=disk(61,pop)+circle(53,bg)+rotate(72,()=>line('M0-54v-5'))+
        rotate(12,()=>line('M-12-45L-6-37L0-46L8-33L12-45'))+line('M-17 29L-8-4H8L17 29ZM-13 27L8-4M13 27L-8-4M-17-4h34v-14h-34zM-21-18L0-30L21-18Z')+line('M17-11L93-46')+circle(4,pop,93,-46);
      break;
    case '展厅':
      body=line('M-108-38H62V-51L109 0L62 51V38H-108Z M-45 22H45M-42 18H42M-42-6H42L0-24Z')+
        repeat(6,i=>line('M'+(i*14-35)+' -6v24h3v-24'))+circle(4,pop,0,-13);
      break;
    case '月球':
      body=disk(54,pop)+circle(9,bg,22,-26)+circle(5,bg,33,-14)+circle(6,bg,-25,23)+
        rotate(12,()=>line('M0-44v-5'))+line('M0-35V0H31M-93 18l-26 11M70-10l36-15M82-4l42-17')+circle(3,ink);
      break;
    case '相册':
      body=[-1,1].map(i=>'<g transform="translate('+i*38+' 0)rotate('+(i*14)+')"><rect x="-43" y="-41" width="86" height="92" fill="'+bg+'"/>'+
        '<rect x="-36" y="-34" width="72" height="65" fill="'+pop+'"/>'+circle(8,bg,16*i,-17)+line('M-36 25L-12-8L10 16L21 6L36 25')+'</g>').join('');
      break;
    case '舞台':
      body=[-1,1].map(i=>'<g transform="translate('+i*40+' 0)rotate('+(i*13)+')"><path fill="'+pop+'" d="M-37-38Q0-26 37-38C41 74-41 74-37-38Z"/>'+
        line('M-25-10q9-8 18 0q-9 8-18 0M7-10q9-8 18 0q-9 8-18 0M-16 15q16 '+(i*16)+' 32 0')+'</g>').join('');
      break;
    case '从声音到形状':
      body=repeat(17,i=>line('M'+Array.from({length:240},(_,j)=>{
        const t=j*Math.PI/119.5;
        return [(60+i*2)*Math.cos(t)+27*Math.sin(n*t+i/19),43*Math.sin(2*t+i*.05)+18*Math.cos(n*t)].join(',');
      }).join('L')))+circle(4,pop,83,-37)+circle(3,pop,-107,3);
      break;
    case '城市表面之下':
      body=disk(65,pop)+circle(58,bg)+circle(48)+rotate(32,()=>line('M0 -50v-6'))+
        rotate(n+5,()=>line('M0-14Q-25-34 0-46Q25-34 0-14Z M0-22V-42'))+
        circle(16,bg)+circle(11)+rotate(5,()=>circle(3,ink,0,7));
      break;
    case '一滴水的旅程':
    case '地图之外':
      body=repeat(19,k=>line('M'+Array.from({length:145},(_,j)=>{
        const x=j*3-216;
        return [x,1.45*k-13+Math.sin(x/48+.045*k)*34+Math.sin(x/19+n)*22+7*Math.cos(x/10+k/4)].join(',');
      }).join('L')))+circle(11,pop,89,-36)+circle(5,ink,89,-36)+circle(4,pop,-70,38);
      break;
    case '看见更小的世界':
      body=repeat(5,k=>'<g transform="translate('+(k-2)*76+' '+[37,-22,4,24,-29][k]+') scale('+(k===2?1:.48)+')">'+
        rotate(n*2,()=>line('M-3-45L0-59 3-45')+circle(2,ink,0,-59))+disk(47,pop)+rotate(n,()=>circle(9,bg,0,28)+circle(5,ink,0,28))+disk(14,bg)+'</g>');
      break;
    case '在故事里岔路':
      body=repeat(8,i=>line('M0 47Q-46 26 -89 44v-'+(72+i*3)+'Q-35 '+(-36-i*4)+' 0 '+(-20-i*3)+'Q45 '+(-42-i*4)+' 89 '+(-28-i*3)+'V44Q45 26 0 47Z'))+
        line('M0-40V47M22-40v40l10-10 10 10v-44')+circle(7,pop,63,-17);
      break;
    case '像素的另一生':
      body=repeat(33,i=>repeat(12,j=>((i-16)**2+(j-6)**2+n*i*j)%13<6?'<rect x="'+(i*9-147)+'" y="'+(j*9-54)+'" width="6" height="6" fill="'+(i%4?ink:pop)+'"/>':''));
      break;
    case '日常事物考古':
      body=rotate(n,()=>'<ellipse rx="19" ry="38" cy="-22" fill="'+bg+'"/>'+line('M0-3Q25-16 0-56'))+disk(25,pop)+disk(12,bg);
  }
  return '<svg class="art" viewBox="0 0 400 144" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="144" fill="'+bg+'"/><g stroke="'+ink+'" fill="none" transform="translate(200 72)"><g opacity=".16" stroke-width=".7">'+repeat(26,i=>line('M'+(16*i-200)+' -72v144'))+repeat(10,i=>line('M-200 '+(16*i-72)+'h400'))+'</g><g stroke-width="'+(index===0?.9:1.45)+'">'+body+'</g></g><text x="16" y="27" fill="'+ink+'" font-size="11" font-family="monospace" letter-spacing="1">N° '+String(index+1).padStart(2,'0')+'</text></svg>';
}
