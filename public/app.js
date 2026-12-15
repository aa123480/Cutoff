const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const PAGE=24,FITS={above:'Above the median',in:'Within the range',reach:'A reach',few:'Few reports'};
let avg=null,fitF='all',offset=0,items=[],total=0,capped=false,meta=null,seq=0,timer,saved=new Set(JSON.parse(ls.get('saved')||'[]'));
const pos=v=>Math.max(0,Math.min(100,(v-65)/35*100));
function card(d){
 const s=saved.has(d.k);let bar;
 if(d.med!=null)bar=`<div class="rng" role="img" aria-label="Middle half of offers ${d.p25} to ${d.p75}, median ${d.med}"><i class="t"></i><i class="q" style="left:${pos(d.p25)}%;width:${Math.max(1,pos(d.p75)-pos(d.p25))}%"></i><i class="m" style="left:${pos(d.med)}%"></i>${avg!=null?`<i class="y" style="left:${pos(avg)}%"></i>`:''}</div><dl class="st"><div><dt>Middle half</dt><dd><b>${d.p25} to ${d.p75}</b></dd></div><div><dt>Median</dt><dd><b>${d.med}</b></dd></div></dl>`;
 else bar=`<p class="uni" style="margin:16px 0 0">${d.o?'Too few offers to show a range.':'No offers reported yet.'}</p>`;
 return`<article class="card"><div class="top"><div><h2>${esc(d.p)}</h2><div class="uni">${esc(d.u)}${d.c?` (${esc(d.c)})`:''}</div></div><div class="tags">${d.fit?`<span class="badge ${d.fit}">${FITS[d.fit]}</span>`:''}<button class="save" data-k="${esc(d.k)}" aria-pressed="${s}" aria-label="${s?'Remove from':'Save to'} my list">♥</button></div></div>${bar}
<div class="ft"><span><i>${d.o}</i> offers</span>${d.r?`<span><i>${d.r}</i> rejected</span>`:''}${d.w?`<span><i>${d.w}</i> waitlisted</span>`:''}${d.f?`<span><i>${d.f}</i> deferred</span>`:''}<button class="eclink" data-p="${esc(d.p)}" data-u="${esc(d.u)}">EC ideas</button></div></article>`}
function segs(){
 const L=[['all','All'],['above','Above median'],['in','In range'],['reach','Reach'],['saved',`Saved (${saved.size})`]];
 $('seg').innerHTML=L.map(([k,t])=>`<button data-k="${k}" aria-pressed="${fitF===k}" ${['above','in','reach'].includes(k)&&avg==null?'disabled':''}>${t}</button>`).join('')}
function draw(){
 $('count').textContent=`${total} program${total===1?'':'s'}`+(avg!=null?` for a ${avg}% average`:'');
 $('grid').innerHTML=items.length?items.map(card).join(''):`<div class="empty">${fitF==='saved'?'Nothing saved yet. Tap the heart on a program to keep it here.':'No programs match. Try a shorter search or clear the filters.'}</div>`;
 $('more').hidden=items.length>=total||capped;
 if(capped)$('count').textContent+='. Search or filter to narrow the list.'}
async function load(append){
 const id=++seq;if(!append)offset=0;
 try{
  const r=await fetch('/api/programs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:$('q').value,u:$('uni').value,sort:$('sort').value,fit:fitF,avg,offset,keys:[...saved]})});
  const j=await r.json();if(id!==seq)return;
  if(!r.ok){$('grid').innerHTML=`<div class="empty">${esc(j.error||'Something went wrong.')}</div>`;return}
  if(!meta){meta=j.meta;j.unis.forEach(u=>{const o=document.createElement('option');o.value=o.textContent=u;$('uni').appendChild(o)})}
  items=append?items.concat(j.items):j.items;total=j.total;capped=j.capped;
  const c=j.counts;
  $('hint').innerHTML=c?`Above the median in <b>${c.above}</b> programs, within the range for <b>${c.in}</b>, and a reach for <b>${c.reach}</b>.`:`${meta.reports.toLocaleString()} reports across ${meta.programs.toLocaleString()} programs at ${meta.unis} universities.`;
  draw()
 }catch(e){if(id===seq)$('grid').innerHTML='<div class="empty">Could not load programs. Check your connection and try again.</div>'}}
function setAvg(raw){
 const v=parseFloat(String(raw).replace(',','.'));avg=v>=50&&v<=100?v:null;
 if(avg==null&&['above','in','reach'].includes(fitF))fitF='all';
 $('copy').hidden=avg==null;
 try{history.replaceState(null,'',avg==null?location.pathname:`?avg=${avg}`)}catch(e){}
 if(avg!=null)ls.set('avg',avg);
 segs();clearTimeout(timer);timer=setTimeout(()=>load(),200);
 if(raw&&avg==null)$('hint').textContent='Enter an average between 50 and 100.'}
$('avg').oninput=e=>setAvg(e.target.value);
$('seg').onclick=e=>{const k=e.target.dataset.k;if(k){fitF=k;segs();load()}};
$('grid').onclick=e=>{const b=e.target.closest('.save');if(!b)return;const k=b.dataset.k;saved.has(k)?saved.delete(k):saved.add(k);ls.set('saved',JSON.stringify([...saved]));segs();if(fitF==='saved')load();else{b.setAttribute('aria-pressed',saved.has(k));b.setAttribute('aria-label',(saved.has(k)?'Remove from':'Save to')+' my list')}};
$('q').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>load(),250)});
['uni','sort'].forEach(i=>$(i).addEventListener('input',()=>load()));
$('more').onclick=()=>{offset+=PAGE;load(true)};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Link copied'}catch(e){$('copy').textContent='Copy the address bar'}setTimeout(()=>$('copy').textContent='Copy link to share',2000)};
const init=new URLSearchParams(location.search).get('avg')||ls.get('avg')||'';
$('avg').value=init;setAvg(init);
