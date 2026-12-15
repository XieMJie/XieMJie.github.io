'use strict';
const $=id=>document.getElementById(id), list=s=>Array.from(document.querySelectorAll(s))
const tx=(en,zh)=>cn?zh:en
let cn=false, group=0, view=0, mode=0, panel=0,playing=0,stamp=0
const path=(g,n)=>'assets/'+g+'-'+n+'.webp'
const colors=['#006f6a','#1569a0','#303caf','#843eb8','#bb3078','#b44e22']
const svg=(body,vb='0 0 300 165')=>'<svg aria-hidden="true" viewBox="'+vb+'">'+body+'</svg>'
const lines=[[0,1,2,3,4,5],[6,7,8,9,10,11],[8,2],[9,3],[8,12,9],[12,13]]
function skeleton(joints,ink,w=1.25){
 const bones=lines.map(c=>'<polyline points="'+c.map(i=>joints[i].join(',')).join(' ')+'"/>').join('')
 return '<g stroke-linecap="round" stroke-linejoin="round" fill="none"><g stroke="white" stroke-width="'+(w+1.1)+'">'+bones+'</g><g stroke="'+ink+'" stroke-width="'+w+'">'+bones+'</g></g>'+joints.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="'+(w*1.5)+'" stroke="'+ink+'" fill="#fff" stroke-width="'+w*.8+'"/>').join('')
}
function tabs(id,fn){
 const bs=list('#'+id+' button')
 bs.forEach((b,i)=>{b.onclick=()=>{bs.forEach((x,k)=>x.setAttribute('aria-pressed',k===i));fn(i)}})
}
const tiles=Array.from({length:6},(_,i)=>{
 $('ground').append(document.createElement('span'))
 const tile=document.createElement('div')
 tile.className='tile';tile.style.backgroundPosition=i*20+'% 50%';$('figures').append(tile)
 return tile
})
function captions(){
 const s=SETS[group]
 $('sample').textContent='3DPW  /  '+s.video
 $('frames').innerHTML=s.frames.map(n=>'<span>'+tx('F','帧 ')+String(n).padStart(4,'0')+'</span>').join('')
 $('auto').lastElementChild.textContent=playing?tx('Pause','暂停旋转'):tx('Auto-rotate','自动旋转')
 $('auto').setAttribute('aria-pressed',!!playing)
 $('poses').alt=tx('Six MoGA predictions from ','六个 MoGA 预测，来自 ')+s.video
 $('stage').setAttribute('aria-label',tx('Drag horizontally or use arrow keys to rotate the six samples.','左右拖动或按方向键来旋转六个样例。'))
}
function paint(g,n){
 const poses=SETS[g].angles[n],url=path(g,n)
 $('poses').src=url
 $('skeletons').innerHTML=poses.map((pts,i)=>'<g transform="translate('+100*i+' 0)">'+skeleton(pts,mode===1?'#1b203d':colors[i])+'</g>').join('')
 tiles.forEach((tile,i)=>{tile.style.backgroundImage='url("'+url+'")';tile.innerHTML=svg(skeleton(poses[i],mode===1?'#1b203d':colors[i]),'0 0 100 120')})
 $('angle').textContent=n*7.5+'°'
 $('yaw').value=n
 $('yaw').setAttribute('aria-valuetext',n*7.5+'°')
 captions()
}
const cache=new Map()
function fetchFrame(g,n){
 const url=path(g,n)
 if(cache.has(url))return cache.get(url)
 const p=new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>{cache.delete(url);rej()};im.src=url})
 cache.set(url,p)
 if(cache.size>54)cache.delete(cache.keys().next().value)
 return p
}
async function show(n){
 view=(n+4800)%48
 const seq=++stamp,current=view
 if(mode!==2){
 try{await fetchFrame(group,current)}catch{if(seq===stamp){stop();$('sample').textContent=tx('View unavailable. Try reset.','视角加载失败，请重置。')}return}
 }
 if(seq!==stamp)return
 paint(group,current);detail()
 if(mode!==2)[1,2,47].forEach(k=>fetchFrame(group,(current+k)%48).catch(()=>{}))
}
function stop(){clearTimeout(playing);playing=0;captions()}
async function tick(){if(!playing)return;await show(view+1);if(playing)playing=setTimeout(tick,130)}
$('auto').onclick=()=>{if(playing)stop();else{playing=setTimeout(tick,80);captions()}}
$('reset').onclick=()=>{stop();show(0)}
$('yaw').oninput=e=>{stop();show(+e.target.value)}
$('stage').onkeydown=e=>{if(['ArrowRight','ArrowLeft','Home'].includes(e.key)){e.preventDefault();stop();show(e.key==='Home'?0:view+(e.key==='ArrowRight'?1:-1))}}
let drag,active=-1;let moved=false
$('stage').onpointerdown=e=>{if(e.target.closest(".step"))return; stop();moved=false;drag=[e.clientX,view];e.target.setPointerCapture(e.pointerId)}
$('stage').onpointermove=e=>{if(drag){if(Math.abs(e.clientX-drag[0])>5)moved=true;let n=drag[1]+Math.round(48*(e.clientX-drag[0])/$('stage').clientWidth);if(view!==(n+4800)%48)show(n)}}
$('stage').onlostpointercapture=()=>drag=null
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
tabs('actions',i=>{stop();group=i;show(0)})
tabs('modes',i=>{stop();mode=i;$('stage').dataset.mode=i;show(view)})
tabs('sets',i=>{panel=i;results()})
$('metric').onchange=results
const metrics=['MPJPE','PA-MPJPE','PVE']
const labels=[['Basketball','篮球'],['Dance','舞蹈'],['Drinking','喝水'],['Hug','拥抱'],['Bench jump','跳凳'],['Mobility','关节活动'],['Downhill walk','下坡行走'],['Cross-country','越野'],['Freestyle','自由动作'],['Golf','高尔夫'],['Parkour 00','跑酷 00'],['Parkour 01','跑酷 01']]
function results(){
 const d=experiments[panel],m=$('metric').selectedIndex,v=metrics[m]
 const names=['CameraHMR',tx('Temporal baseline','时序基线'),tx('Light fusion','轻量融合'),tx('Motion guard','运动保护'),tx('MoGA · Joint calibration','MoGA · 关节校准')]
 $('coverage').textContent=(panel?'182 / 186':'163 / 167')+tx(' person-frames matched · 12 videos',' 个有效人帧匹配成功 · 12 段视频')
 $('table').innerHTML=d.all.map((row,i)=>'<tr><td>'+names[i]+'</td>'+row.map(x=>'<td>'+x.toFixed(2)+'</td>').join('')+'</tr>').join('')
 const gains=d.all[1].map((x,i)=>(x-d.all[4][i]).toFixed(2))
 $('stats').textContent=tx('Lower is better. Compared with the same mesh fitter using the temporal baseline, joint calibration reduces MPJPE by '+gains[0]+' mm, PA-MPJPE by '+gains[1]+' mm and PVE by '+gains[2]+' mm.','单位为毫米，越低越好。使用相同的网格拟合器，与时序基线相比，关节校准版的 MPJPE、PA-MPJPE 和 PVE 分别降低 '+gains.join('、')+' mm。')
 const arr=d.seq.map(([k,n,base,old,light,guard,ours],i)=>({k,n,delta:ours[m]-old[m],label:tx(...labels[i])})).sort((a,b)=>a.delta-b.delta)
 const max=Math.ceil(Math.max(...arr.map(t=>Math.abs(t.delta))))
 $('chart').innerHTML=arr.map(({k,n,delta,label})=>'<div class="line '+(delta>0?'up':'')+'" title="'+k+' · n = '+n+'"><span>'+label+'</span><i style="--w:'+Math.abs(delta)*49/max+'%"></i><strong>'+(delta>0?'+':'')+delta.toFixed(2)+'</strong></div>').join('')
 const ci='['+d.ci[m].join(', ')+'] mm',wins=arr.filter(t=>t.delta<0).length,worst=arr.at(-1)
 $('note').textContent=tx('MoGA lowers '+v+' in '+wins+' of 12 videos. The largest increase is '+worst.delta.toFixed(2)+' mm on '+worst.label+'. The paired 95% interval for the mean change is '+ci+'.', 'MoGA 在 12 段视频中的 '+wins+' 段上降低了 '+v+'。退化最大的是'+worst.label+'，误差增加 '+worst.delta.toFixed(2)+' mm。均值变化的配对 95% 区间为 '+ci+'。')+((+d.ci[m][1]>=0)?tx(' The interval includes zero.',' 区间包含零。'):'')
}
function diagram(){
 let frames=''
 for(let i=-4;i<=4;i++){
 const x=150+i*28+Math.sign(i)*10,h=i===0?94:65-Math.abs(i)*3,w=i===0?48:28
 frames+='<rect x="'+(x-w/2)+'" y="'+(76-h/2)+'" width="'+w+'" height="'+h+'" rx="4" fill="'+(i===0?'#645add':'#dfe4f7')+'" stroke="#fff" stroke-width="2"/><text x="'+x+'" y="142" font-family="monospace" font-size="11" text-anchor="middle" fill="#454f75">'+(i===0?'t':i<0?i:'+'+i)+'</text>'
 }
 $('window').innerHTML=svg(frames+'<g transform="translate(118,39)scale(.63)">'+skeleton(SETS[0].angles[0][0],'#38339e',2)+'</g>')
 let pts=SETS[1].angles[0][1]
 $('cal').innerHTML=svg('<g transform="translate(2,8) scale(1.16)">'+skeleton(pts,'#544ccb',1.7)+'</g>'+[0,10,8].map((k,i)=>{let x=2+pts[k][0]*1.16,y=8+pts[k][1]*1.16;return '<path d="M'+x+' '+y+' L136 '+(115-i*35)+'h22" stroke="#8993ae" stroke-dasharray="3 3" fill="none"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="'+colors[i*2]+'"/><rect x="160" y="'+(110-i*35)+'" width="110" height="10" rx="5" fill="#e5e8f1"/><rect x="160" y="'+(110-i*35)+'" width="'+[59,98,31][i]+'" height="10" rx="5" fill="'+colors[i*2]+'"/>'}).join(''))
 $('fit').innerHTML=svg('<g transform="translate(6 10)scale(1.15)">'+skeleton(SETS[0].angles[0][3],'#7041ae',1.8)+'</g><path d="M128 82h38m-9-8 9 8-9 8" stroke="#68728e" stroke-width="2" fill="none"/><svg x="169" y="10" width="120" height="144" viewBox="1200 0 400 480"><image href="assets/0-0.webp" width="2400" height="480"/></svg>')
}
list('[data-zh]').forEach(x=>x.dataset.en=x.innerHTML)
function language(){
 document.documentElement.lang=cn?'zh':'en'
 list('[data-zh]').forEach(x=>x.innerHTML=cn?x.dataset.zh:x.dataset.en)
 $('language').lastElementChild.textContent=cn?'EN':'中文'
 $('reset').setAttribute('aria-label',tx('Reset view','重置视角'))
 $('yaw').setAttribute('aria-label',tx('Viewing angle','旋转角度'))
 $('metric').setAttribute('aria-label',tx('Metric','指标'))
 results();captions()
}
$('language').onclick=()=>{cn=!cn;language();detail()}
$('stage').dataset.mode=0;language();diagram();paint(0,0)



function detail(){
 const box=$('closeup')
 $('solo').hidden=active===-1
 $('stage').classList.toggle('single',active!==-1)
 if(active===-1)return
 const s=SETS[group]
 box.style.backgroundImage='url("'+path(group,view)+'")'
 box.style.backgroundPosition=active*20+'% 50%'
 box.innerHTML=svg(skeleton(s.angles[view][active],mode===1?'#161e42':colors[active],.95),'0 0 100 120')
 $('soloLabel').textContent=tx('Frame ','帧 ')+s.frames[active]+'  ·  '+(active+1)+' / 6'
}
for(let i=0;i<6;i++){
 const b=document.createElement('button')
 b.setAttribute('aria-label','View pose '+(i+1))
 b.onclick=e=>{if(!moved||!e.detail){active=i;detail();$('exit').focus({preventScroll:true})}}
 $('pick').appendChild(b)
}
$('exit').onclick=()=>{let last=active;active=-1;detail();$('pick').children[last].focus({preventScroll:true})}
$('prev').onclick=()=>{active=(active+5)%6;detail()}
$('next').onclick=()=>{active=(active+1)%6;detail()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active>=0)$('exit').click()})

